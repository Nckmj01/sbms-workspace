const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const { auth } = require('express-oauth2-jwt-bearer');
const { authorizeRoles } = require('../middleware/authRbac');

const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const { ML_SERVICE_URL } = require('../config/serviceUrls');

// Helper function to extract 10 model features from a beneficiary and their location
function extractStudentFeatures(student) {
  const loc = student.location || student.institution?.location;

  return {
    income_index: student.income_index || 3,
    is_informal_settlement: student.is_informal_settlement ? 1 : 0,
    bursary_dependence: student.bursary_dependence || 0,
    commute_distance_km: student.commute_distance_km || 3.0,
    displacement_history: student.displacement_history || 0,
    elevation_dem: loc?.elevation_dem || 1660.0,
    distance_to_river_m: loc?.distance_to_river_m || 500.0,
    is_flood_zone: loc?.is_flood_zone ? 1 : 0,
    rainfall_mm: loc?.rainfall_avg_mm || 90.0,
    assistance_history_count: student.assistance_records?.length || 0
  };
}

// Helper fallback heuristic if ML service is cold or restarting
function calculateFallbackTriage(features) {
  let score = 0;
  if (features.is_flood_zone === 1) score += 5;
  if (features.distance_to_river_m < 80) score += 3;
  if (features.elevation_dem < 1630) score += 2;
  score += (6 - features.income_index) * 1.5;
  if (features.is_informal_settlement === 1) score += 2.5;

  if (score >= 15) {
    return {
      tier: 2,
      tier_label: 'Tier 1: Emergency Disbursal',
      confidence: 0.85,
      justification: 'High flash-flood exposure and economic vulnerability assessed via baseline heuristic.'
    };
  } else if (score >= 9) {
    return {
      tier: 1,
      tier_label: 'Tier 2: Priority Aid',
      confidence: 0.80,
      justification: 'Moderate flood disruption risk requiring academic retention support.'
    };
  } else {
    return {
      tier: 0,
      tier_label: 'Tier 3: General Support',
      confidence: 0.90,
      justification: 'Low environmental hazard baseline and standard vulnerability.'
    };
  }
}

// 1. GET /api/triage/queue - Retrieve all students grouped/sorted by triage tier
router.get('/queue', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer', 'Institution Admin'), async (req, res) => {
  try {
    const { tier, status } = req.query;

    const beneficiaries = await prisma.beneficiary.findMany({
      include: {
        location: true,
        institution: { include: { location: true } },
        assistance_records: {
          orderBy: { date_provided: 'desc' }
        },
        triage_assessments: {
          orderBy: { assessed_at: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const queue = beneficiaries.map(b => {
      const loc = b.location || b.institution?.location;
      const latestAssessment = b.triage_assessments?.[0];
      const completedAssistance = b.assistance_records?.find(
        a => a.status && (a.status.toLowerCase() === 'completed' || a.status.toLowerCase() === 'disbursed')
      );
      const hasCompletedAssistance = Boolean(completedAssistance);

      return {
        id: b.id,
        registration_number: b.registration_number,
        name: b.full_name,
        category: b.category,
        location_name: loc ? `${loc.ward}, ${loc.sub_county}` : 'Unknown Location',
        is_flood_zone: loc?.is_flood_zone || false,
        elevation_dem: loc?.elevation_dem || null,
        distance_to_river_m: loc?.distance_to_river_m || null,
        income_index: b.income_index || 3,
        is_informal_settlement: b.is_informal_settlement,
        bursary_dependence: b.bursary_dependence || 0,
        triage_tier: latestAssessment ? latestAssessment.triage_tier : 0,
        tier_label: latestAssessment ? latestAssessment.tier_label : 'Tier 3: General Support',
        confidence: latestAssessment ? latestAssessment.confidence : 0.75,
        justification: latestAssessment ? latestAssessment.justification_text : 'Pending automated evaluation',
        is_override: latestAssessment ? latestAssessment.is_override : false,
        override_reason: latestAssessment ? latestAssessment.override_reason : null,
        assessed_at: latestAssessment ? latestAssessment.assessed_at : null,
        assistance_status: hasCompletedAssistance ? 'Resolved' : 'Pending',
        has_active_assistance: hasCompletedAssistance,
        latest_assistance: completedAssistance ? {
          type: completedAssistance.assistance_type,
          description: completedAssistance.description,
          date: completedAssistance.date_provided
        } : null
      };
    });

    // Filter by tier if specified
    let filteredQueue = tier !== undefined && tier !== 'ALL'
      ? queue.filter(item => String(item.triage_tier) === String(tier))
      : queue;

    // Filter by assistance status (pending vs resolved) if specified
    if (status && status !== 'ALL') {
      filteredQueue = filteredQueue.filter(item => item.assistance_status.toLowerCase() === status.toLowerCase());
    }

    res.json({
      success: true,
      count: filteredQueue.length,
      data: filteredQueue
    });
  } catch (error) {
    console.error('Error fetching triage queue:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 2. POST /api/triage/assess/:id - Trigger an on-demand assessment for a specific student
router.post('/assess/:id', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { id } = req.params;

    const student = await prisma.beneficiary.findFirst({
      where: {
        OR: [{ id: id }, { registration_number: id }]
      },
      include: {
        location: true,
        institution: { include: { location: true } },
        assistance_records: true
      }
    });

    if (!student) {
      return res.status(404).json({ success: false, error: `Beneficiary '${id}' not found.` });
    }

    const features = extractStudentFeatures(student);
    let prediction;

    // Call Python FastAPI ML Service
    try {
      const mlResponse = await fetch(`${ML_SERVICE_URL}/predict/triage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(features)
      });

      if (mlResponse.ok) {
        prediction = await mlResponse.json();
      } else {
        throw new Error(`ML Service returned status ${mlResponse.status}`);
      }
    } catch (mlError) {
      console.warn('ML Service unreachable, using resilient heuristic fallback:', mlError.message);
      prediction = calculateFallbackTriage(features);
    }

    // Save assessment to PostgreSQL database
    const savedAssessment = await prisma.triageAssessment.create({
      data: {
        beneficiary_id: student.id,
        triage_tier: prediction.tier,
        tier_label: prediction.tier_label,
        confidence: prediction.confidence,
        justification_text: prediction.justification || 'Generated via dual-layered flood intelligence engine.',
        model_version: prediction.model_version || 'XGBoost_Triage_v1',
        is_override: false
      }
    });

    res.status(201).json({
      success: true,
      data: savedAssessment
    });
  } catch (error) {
    console.error('Error during triage assessment:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 3. GET /api/triage/explain/:id - Retrieve SHAP feature contributions and explanation
router.get('/explain/:id', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { id } = req.params;

    const student = await prisma.beneficiary.findFirst({
      where: {
        OR: [{ id: id }, { registration_number: id }]
      },
      include: {
        location: true,
        institution: { include: { location: true } },
        assistance_records: true,
        triage_assessments: {
          orderBy: { assessed_at: 'desc' },
          take: 1
        }
      }
    });

    if (!student) {
      return res.status(404).json({ success: false, error: `Beneficiary '${id}' not found.` });
    }

    const features = extractStudentFeatures(student);
    let explanation;

    try {
      const mlResponse = await fetch(`${ML_SERVICE_URL}/explain/triage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(features)
      });

      if (mlResponse.ok) {
        explanation = await mlResponse.json();
      } else {
        throw new Error(`ML Service explain endpoint failed: ${mlResponse.status}`);
      }
    } catch (mlError) {
      console.warn('ML explanation service unreachable, generating structured fallback:', mlError.message);
      explanation = {
        tier: student.triage_assessments?.[0]?.triage_tier || 0,
        tier_label: student.triage_assessments?.[0]?.tier_label || 'Tier 3: General Support',
        shap_values: {
          is_flood_zone: features.is_flood_zone ? 0.45 : -0.25,
          income_index: (6 - features.income_index) * 0.1,
          distance_to_river_m: features.distance_to_river_m < 100 ? 0.35 : -0.20,
          elevation_dem: features.elevation_dem < 1630 ? 0.20 : -0.15
        },
        top_features: ['is_flood_zone', 'income_index', 'distance_to_river_m'],
        justification_text: student.triage_assessments?.[0]?.justification_text || 'Assessment computed using localized geospatial flood indicators.'
      };
    }

    res.json({
      success: true,
      student_id: student.registration_number,
      full_name: student.full_name,
      explanation
    });
  } catch (error) {
    console.error('Error fetching triage explanation:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 4. POST /api/triage/:id/override - Save authorized officer manual adjustment with audit trail
router.post('/:id/override', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { id } = req.params;
    const { override_tier, override_reason, officer_id } = req.body;

    if (override_tier === undefined || !override_reason) {
      return res.status(400).json({ success: false, error: 'Both override_tier and override_reason are required.' });
    }

    const student = await prisma.beneficiary.findFirst({
      where: {
        OR: [{ id: id }, { registration_number: id }]
      }
    });

    if (!student) {
      return res.status(404).json({ success: false, error: `Beneficiary '${id}' not found.` });
    }

    const tierLabels = {
      0: 'Tier 3: General Support',
      1: 'Tier 2: Priority Aid',
      2: 'Tier 1: Emergency Disbursal'
    };

    const newAssessment = await prisma.triageAssessment.create({
      data: {
        beneficiary_id: student.id,
        triage_tier: parseInt(override_tier, 10),
        tier_label: tierLabels[override_tier] || 'Custom Tier',
        confidence: 1.0,
        justification_text: `[Manual Officer Override]: ${override_reason}`,
        is_override: true,
        override_reason: override_reason,
        override_officer: officer_id || 'Emergency_Response_Officer'
      }
    });

    // Record audit trail entry
    await prisma.auditLog.create({
      data: {
        user_id: officer_id || 'Emergency_Response_Officer',
        action: `TRIAGE_OVERRIDE_TO_TIER_${override_tier}`,
        record_reference: student.id
      }
    });

    res.status(201).json({
      success: true,
      message: 'Triage override successfully saved and logged to audit trail.',
      data: newAssessment
    });
  } catch (error) {
    console.error('Error recording triage override:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
