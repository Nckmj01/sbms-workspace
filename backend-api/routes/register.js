const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');
const { auth } = require('express-oauth2-jwt-bearer');
const auditLogMiddleware = require('../middleware/audit');
const { authorizeRoles, maskSensitiveData } = require('../middleware/authRbac');

const prisma = new PrismaClient();

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const { ML_DUPLICATE_URL } = require('../config/serviceUrls');

function getLevenshteinSimilarity(str1, str2) {
  if (!str1 || !str2) return 0.0;
  const s1 = String(str1).toLowerCase().trim();
  const s2 = String(str2).toLowerCase().trim();
  if (s1 === s2) return 1.0;

  const distance = levenshtein.get(s1, s2);
  const maxLength = Math.max(s1.length, s2.length);
  if (maxLength === 0) return 1.0;

  return 1 - (distance / maxLength);
}

const handleRegistration = async (req, res) => {
  try {
    let {
      registration_number,
      full_name,
      email,
      phone,
      national_identification_number,
      date_of_birth,
      institution_id,
      location_id
    } = req.body;

    if (!full_name || !email || !phone || !national_identification_number) {
      return res.status(400).json({ error: "Missing required registration attributes." });
    }

    email = String(email).trim().toLowerCase();
    phone = String(phone).trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ error: "A valid beneficiary email address is required." });
    }

    // Auto-generate Registration Number if not passed from frontend
    if (!registration_number) {
      const year = new Date().getFullYear();
      const randomSeq = Math.floor(1000 + Math.random() * 9000);
      registration_number = `STR-${year}-${randomSeq}`;
    }

    // Ensure national ID is stored clean (digits only)
    const cleanNationalID = String(national_identification_number).replace(/\D/g, '');

    // Resolve location_id from selected institution if not explicitly passed
    let finalLocationId = location_id ? parseInt(location_id, 10) : null;
    if (!finalLocationId && institution_id) {
      const inst = await prisma.institution.findUnique({
        where: { id: parseInt(institution_id, 10) }
      });
      finalLocationId = inst?.location_id || null;
    }

    const existingStudents = await prisma.beneficiary.findMany();

    for (const student of existingStudents) {
      const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
      const id_sim = getLevenshteinSimilarity(
        cleanNationalID,
        student.national_identification_number
      );

      const dob1 = date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : '';
      const dob2 = student.date_of_birth ? new Date(student.date_of_birth).toISOString().split('T')[0] : '';
      const dob_sim = (dob1 && dob2) ? getLevenshteinSimilarity(dob1, dob2) : 0.5;

      if (name_jaro < 0.60 && id_sim < 0.60) continue;

      let isDuplicate = false;
      let probability = 0.0;

      try {
        const mlResponse = await fetch(ML_DUPLICATE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name_jaro_winkler: name_jaro,
            national_id_levenshtein: id_sim,
            dob_similarity: dob_sim
          })
        });

        if (mlResponse.ok) {
          const mlData = await mlResponse.json();
          isDuplicate = Boolean(mlData.is_duplicate);
          probability = typeof mlData.duplicate_probability === 'number' ? mlData.duplicate_probability : 0.85;
        } else {
          // Heuristic fallback if ML service returns non-200
          if (name_jaro >= 0.85 || id_sim >= 0.90) {
            isDuplicate = true;
            probability = Math.max(name_jaro, id_sim);
          }
        }
      } catch (mlErr) {
        // Heuristic fallback if ML service is cold or unreachable
        if (name_jaro >= 0.85 || id_sim >= 0.90) {
          isDuplicate = true;
          probability = Math.max(name_jaro, id_sim);
        }
      }

      if (isDuplicate) {
        const generatedFlagId = `FLG-${Date.now().toString().slice(-6)}`;
        const confidenceScore = parseFloat((probability * 100).toFixed(1));

        await prisma.duplicateFlag.create({
          data: {
            flagId: generatedFlagId,
            existingRecordId: String(student.id),
            existingRecordName: student.full_name,
            existingDob: student.date_of_birth ? new Date(student.date_of_birth).toISOString().split('T')[0] : 'N/A',
            existingRegNo: student.registration_number,
            newRecordId: `TEMP-${Date.now().toString().slice(-4)}`,
            newRecordName: full_name,
            newDob: date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : 'N/A',
            newRegNo: registration_number,
            score: confidenceScore,
            status: 'Pending',
            mismatchField: name_jaro < id_sim ? 'Name variation' : 'National ID mismatch'
          }
        });

        return res.status(202).json({
          status: "flagged",
          message: `Registration paused. Potential duplicate flagged (${confidenceScore}% similarity match with ${student.full_name}).`,
          confidence: probability,
          flagId: generatedFlagId,
          matched_student: student.full_name,
          potential_match: student.registration_number
        });
      }
    }

    // Auto-enrich informal settlement flag based on known Nairobi settlement locations
    let isInformal = false;
    let locationDetails = null;

    if (finalLocationId) {
      locationDetails = await prisma.location.findUnique({
        where: { id: finalLocationId }
      });
      if (locationDetails) {
        const communityLower = (locationDetails.community || '').toLowerCase();
        const wardLower = (locationDetails.ward || '').toLowerCase();
        if (
          communityLower.includes('mukuru') ||
          communityLower.includes('mathare') ||
          communityLower.includes('kibera') ||
          communityLower.includes('gatwekera') ||
          wardLower.includes('kwa njenga') ||
          wardLower.includes('mabatini')
        ) {
          isInformal = true;
        }
      }
    }

    const newStudent = await prisma.beneficiary.create({
      data: {
        registration_number,
        full_name,
        email,
        phone,
        national_identification_number: cleanNationalID,
        date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
        institution_id: parseInt(institution_id, 10) || 1,
        location_id: finalLocationId,
        income_index: req.body.income_index ? parseInt(req.body.income_index, 10) : 3,
        is_informal_settlement: req.body.is_informal_settlement !== undefined ? Boolean(req.body.is_informal_settlement) : isInformal,
        bursary_dependence: req.body.bursary_dependence !== undefined ? parseInt(req.body.bursary_dependence, 10) : 1,
        commute_distance_km: req.body.commute_distance_km ? parseFloat(req.body.commute_distance_km) : 4.0,
        displacement_history: req.body.displacement_history ? parseInt(req.body.displacement_history, 10) : 0,
        communication_preference: {
          create: { permitted_channels: 'SMS', consent_status: true }
        }
      }
    });

    // Auto-compute baseline initial triage assessment in PostgreSQL
    const floodZone = locationDetails?.is_flood_zone || false;
    const incomeIdx = newStudent.income_index || 3;
    let initialTier = 0;
    let initialLabel = 'Tier 3: General Support';

    if (floodZone && incomeIdx <= 2) {
      initialTier = 2;
      initialLabel = 'Tier 1: Emergency Disbursal';
    } else if (floodZone || incomeIdx <= 2) {
      initialTier = 1;
      initialLabel = 'Tier 2: Priority Aid';
    }

    await prisma.triageAssessment.create({
      data: {
        beneficiary_id: newStudent.id,
        triage_tier: initialTier,
        tier_label: initialLabel,
        confidence: 0.88,
        justification_text: `Initial registration profile triaged via ${locationDetails?.community || 'sub-location'} flood and HEF Band ${incomeIdx} parameters.`,
        model_version: 'XGBoost_Triage_v1',
        is_override: false
      }
    });

    res.status(201).json({
      status: "success",
      message: "Student registered and automatically triaged successfully.",
      data: newStudent
    });
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'A beneficiary record already uses this email or registration number.' });
    }
    console.error("Registration Error:", error);
    res.status(500).json({ error: "Internal server error during registration." });
  }
};

router.post('/', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), handleRegistration);
router.post('/register', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), handleRegistration);

const resolveAuthenticatedBeneficiary = async (req, res) => {
  const payload = req.auth?.payload || {};
  const roles = payload['https://sbms.org/roles'] || [];
  if (!roles.includes('Beneficiary')) {
    res.status(403).json({ success: false, error: 'Beneficiary access is required.' });
    return null;
  }

  const email = String(payload['https://sbms.org/email'] || payload.email || '').trim().toLowerCase();
  const emailVerified = payload['https://sbms.org/email_verified'] ?? payload.email_verified;
  if (!email || emailVerified !== true) {
    res.status(403).json({ success: false, error: 'A verified email claim is required to access your beneficiary profile.' });
    return null;
  }

  const beneficiary = await prisma.beneficiary.findFirst({
    where: { email: { equals: email, mode: 'insensitive' } },
    include: { institution: { select: { name: true } }, location: { select: { county: true, sub_county: true, ward: true } } }
  });
  if (!beneficiary) {
    res.status(404).json({ success: false, error: 'No beneficiary record is linked to this account email.' });
    return null;
  }
  return beneficiary;
};

router.get('/me', async (req, res) => {
  try {
    const beneficiary = await resolveAuthenticatedBeneficiary(req, res);
    if (!beneficiary) return;
    res.json({ success: true, data: {
      id: beneficiary.id,
      registration_number: beneficiary.registration_number,
      full_name: beneficiary.full_name,
      email: beneficiary.email,
      phone: beneficiary.phone,
      status: beneficiary.status,
      category: beneficiary.category,
      institution: beneficiary.institution?.name || null,
      location: beneficiary.location ? [beneficiary.location.ward, beneficiary.location.sub_county, beneficiary.location.county].filter(Boolean).join(', ') : null
    } });
  } catch (error) {
    console.error('Beneficiary self-profile fetch error:', error);
    res.status(500).json({ success: false, error: 'Could not load beneficiary profile.' });
  }
});

router.get('/me/assistance', async (req, res) => {
  try {
    const beneficiary = await resolveAuthenticatedBeneficiary(req, res);
    if (!beneficiary) return;
    const records = await prisma.assistanceRecord.findMany({
      where: { beneficiary_id: beneficiary.id },
      select: { id: true, assistance_type: true, description: true, status: true, date_provided: true },
      orderBy: { date_provided: 'desc' }
    });
    res.json({ success: true, data: records });
  } catch (error) {
    console.error('Beneficiary assistance history fetch error:', error);
    res.status(500).json({ success: false, error: 'Could not load assistance history.' });
  }
});

// NEW: Institution Onboarding Route (With Address & Coordinates Support)
router.post('/institution', checkJwt, authorizeRoles('System Admin', 'Registration Officer', 'Institution Admin'), async (req, res) => {
  try {
    let { name, code, type, contact_email, address, latitude, longitude, location_id } = req.body;

    if (!name) {
      return res.status(400).json({ error: "Institution name is required." });
    }

    // Auto-generate code if missing
    if (!code) {
      const words = name.trim().split(/\s+/);
      const initials = words.map(w => w[0].toUpperCase()).join('').slice(0, 3);
      const randomNum = Math.floor(100 + Math.random() * 900);
      code = `${initials}-${randomNum}`;
    }

    const newInstitution = await prisma.institution.create({
      data: {
        name,
        code,
        type: type || 'University',
        contact_email: contact_email || null,
        address: address || null,
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        location_id: location_id ? parseInt(location_id, 10) : null
      }
    });

    res.status(201).json({
      success: true,
      message: "Institution onboarded successfully.",
      data: newInstitution
    });
  } catch (error) {
    console.error('Institution onboarding error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/directory', checkJwt, authorizeRoles('System Admin', 'Registration Officer', 'Institution Admin'), maskSensitiveData, async (req, res) => {
  try {
    const { search, institution_id, status } = req.query;
    const where = {};

    if (search) {
      where.OR = [
        { full_name: { contains: search, mode: 'insensitive' } },
        { registration_number: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { phone: { contains: search, mode: 'insensitive' } },
        { national_identification_number: { contains: search, mode: 'insensitive' } }
      ];
    }
    if (institution_id) where.institution_id = parseInt(institution_id, 10);
    if (status) where.status = status;

    const beneficiaries = await prisma.beneficiary.findMany({
      where,
      include: {
        institution: { include: { location: true } },
        location: true
      },
      orderBy: { id: 'desc' }
    });

    res.json({ success: true, data: beneficiaries });
  } catch (error) {
    console.error('Directory fetch error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/affected', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { risk_level, county, sub_county, ward } = req.query;

    const locationFilter = {};
    if (risk_level) locationFilter.risk_level = risk_level;
    if (county) locationFilter.county = county;
    if (sub_county) locationFilter.sub_county = sub_county;
    if (ward) locationFilter.ward = ward;

    const affectedBeneficiaries = await prisma.beneficiary.findMany({
      where: risk_level ? { location: { is: { risk_level } } } : {},
      include: {
        location: true,
        institution: { include: { location: true } }
      }
    });

    res.json({
      success: true,
      count: affectedBeneficiaries.length,
      data: affectedBeneficiaries
    });
  } catch (error) {
    console.error('Error fetching affected beneficiaries:', error);
    res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

router.get('/:id', checkJwt, maskSensitiveData, async (req, res) => {
  try {
    const { id } = req.params;
    const beneficiary = await prisma.beneficiary.findUnique({
      where: { id: parseInt(id, 10) || id },
      include: {
        institution: { include: { location: true } },
        location: true
      }
    });

    if (!beneficiary) {
      return res.status(404).json({ success: false, error: "Beneficiary not found." });
    }

    res.json({ success: true, data: beneficiary });
  } catch (error) {
    console.error('Fetch profile error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.put('/:id', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), auditLogMiddleware('UPDATE_BENEFICIARY'), async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;

    const updateData = {};
    if (body.full_name !== undefined) updateData.full_name = body.full_name;
    if (body.email !== undefined) updateData.email = body.email ? String(body.email).trim().toLowerCase() : null;
    if (body.phone !== undefined) updateData.phone = body.phone ? String(body.phone).trim() : null;
    if (body.registration_number !== undefined) updateData.registration_number = body.registration_number;
    if (body.national_identification_number !== undefined) updateData.national_identification_number = body.national_identification_number;
    if (body.date_of_birth !== undefined) updateData.date_of_birth = body.date_of_birth ? new Date(body.date_of_birth) : null;
    if (body.category !== undefined) updateData.category = body.category;
    if (body.status !== undefined) updateData.status = body.status;
    if (body.institution_id !== undefined) updateData.institution_id = parseInt(body.institution_id, 10);
    if (body.location_id !== undefined) updateData.location_id = body.location_id ? parseInt(body.location_id, 10) : null;

    const updated = await prisma.beneficiary.update({
      where: { id: parseInt(id, 10) || id },
      data: updateData,
      include: {
        institution: { include: { location: true } },
        location: true
      }
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error('Update beneficiary error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.delete('/:id', checkJwt, authorizeRoles('System Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    await prisma.beneficiary.delete({
      where: { id: parseInt(id, 10) || id }
    });
    res.json({ success: true, message: `Beneficiary ${id} deleted permanently.` });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete beneficiary." });
  }
});

module.exports = router;
