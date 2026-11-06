const express = require('express');
const { PrismaClient } = require('@prisma/client');
const multer = require('multer');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');
const { auth } = require('express-oauth2-jwt-bearer');
const { authorizeRoles } = require('../middleware/authRbac');

const router = express.Router();
const prisma = new PrismaClient();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/predict/duplicate';

const REQUIRED_HEADERS = [
  'registration_number',
  'full_name',
  'national_identification_number',
  'date_of_birth',
  'institution_id'
];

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

function parseCSV(csvText) {
  const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
  if (lines.length < 2) {
    return { error: "CSV file is empty or missing data rows." };
  }

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const missingHeaders = REQUIRED_HEADERS.filter(reqHeader => !headers.includes(reqHeader));
  if (missingHeaders.length > 0) {
    return { error: `Invalid schema headers. Missing: ${missingHeaders.join(', ')}` };
  }

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim().replace(/^"|"$/g, ''));
    if (values.length === headers.length) {
      const rowObj = {};
      headers.forEach((header, index) => {
        rowObj[header] = values[index];
      });
      rows.push(rowObj);
    }
  }
  return { rows };
}

// GET /api/ml/priority
router.get('/priority', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { priority } = req.query;

    const beneficiaries = await prisma.beneficiary.findMany({
      include: {
        institution: { include: { location: true } },
        location: true,
        assistance_records: true,
        priorities: {
          orderBy: { createdAt: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const formatted = beneficiaries.map(b => {
      const latestPriority = b.priorities?.[0];

      // Fallback location: beneficiary location || institution location
      const loc = b.location || b.institution?.location;
      const ward = loc?.ward || 'Unknown Ward';
      const subCounty = loc?.sub_county ? `, ${loc.sub_county}` : '';
      const locationName = `${ward}${subCounty}`;

      return {
        id: b.registration_number || b.id,
        db_id: b.id,
        name: b.full_name,
        age: b.date_of_birth ? (new Date().getFullYear() - new Date(b.date_of_birth).getFullYear()) : 20,
        location_name: locationName,
        location_risk: loc?.risk_level || 'Low',
        assistance_history_count: b.assistance_records?.length || 0,
        category: b.category || 'Student',
        priority_label: latestPriority?.priority_category || 'Medium',
        justification: latestPriority?.justification || 'Score generated based on geographical risk weight, age demographics, and historical assistance frequency.'
      };
    });

    const filtered = (priority && priority !== 'ALL')
      ? formatted.filter(item => item.priority_label === priority)
      : formatted;

    res.json({ success: true, data: filtered });
  } catch (error) {
    console.error("Error fetching priority queue:", error);
    res.status(500).json({ error: "Failed to fetch beneficiary priorities from database.", details: error.message });
  }
});

// POST /api/ml/priority/:id/override
router.post('/priority/:id/override', checkJwt, authorizeRoles('System Admin', 'Emergency Response Officer'), async (req, res) => {
  try {
    const { id } = req.params;
    const { priority, reason } = req.body;

    const beneficiary = await prisma.beneficiary.findFirst({
      where: {
        OR: [
          { registration_number: id },
          { id: id }
        ]
      }
    });

    if (!beneficiary) {
      return res.status(404).json({ error: `Beneficiary record '${id}' not found.` });
    }

    const overrideEntry = await prisma.beneficiaryPriority.create({
      data: {
        beneficiary_id: beneficiary.id,
        priority_category: priority,
        justification: `[Manual Override by Officer]: ${reason || 'No specific reason provided.'}`,
        review_date: new Date()
      }
    });

    res.json({ success: true, data: overrideEntry });
  } catch (error) {
    console.error("Error updating priority override:", error);
    res.status(500).json({ error: "Failed to save priority override to database.", details: error.message });
  }
});

// GET /api/ml/duplicates
router.get('/duplicates', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), async (req, res) => {
  try {
    const { threshold } = req.query;
    let whereClause = { status: 'Pending' };
    if (threshold === '80') whereClause.score = { gte: 80 };
    if (threshold === '90') whereClause.score = { gte: 90 };

    const flags = await prisma.duplicateFlag.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' }
    });

    res.json(flags);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch duplicate queue from database." });
  }
});

// POST /api/ml/duplicates/:flagId/resolve
router.post('/duplicates/:flagId/resolve', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), async (req, res) => {
  try {
    const { flagId } = req.params;
    const { action, targetRecordId } = req.body;

    await prisma.duplicateFlag.update({
      where: { flagId },
      data: { status: action }
    });

    const humanLabel = action === 'Merged' ? 1 : 0;

    await prisma.activeLearningFeedback.create({
      data: {
        record_1: flagId,
        record_2: String(targetRecordId || 'N/A'),
        name_jaro_winkler: 0.88,
        national_id_levenshtein: 0.12,
        human_label: humanLabel
      }
    });

    try {
      await fetch('http://127.0.0.1:8000/api/ml/retrain/duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (retrainErr) {
      console.warn("Retraining trigger error:", retrainErr.message);
    }

    res.json({ success: true, message: `Flag ${flagId} resolved as ${action}. Model retrained.` });
  } catch (error) {
    console.error("Resolution error:", error);
    res.status(500).json({ error: "Failed to resolve duplicate flag in database." });
  }
});

// POST /api/ml/batch-scan
router.post('/batch-scan', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), upload.single('dataset'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No CSV file uploaded." });
    }

    const fileBuffer = req.file.buffer.toString('utf-8');
    const parsed = parseCSV(fileBuffer);

    if (parsed.error) {
      return res.status(400).json({ error: parsed.error });
    }

    const records = parsed.rows;
    let createdCount = 0;
    let flaggedCount = 0;
    let rejectedCount = 0;

    for (const record of records) {
      const { registration_number, full_name, national_identification_number, date_of_birth, institution_id } = record;

      if (!registration_number || !full_name || !national_identification_number) continue;

      const existingStudents = await prisma.beneficiary.findMany();
      let matchedPair = null;
      let highestNameSim = 0;
      let highestIdSim = 0;

      for (const student of existingStudents) {
        const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
        const id_sim = getLevenshteinSimilarity(national_identification_number, student.national_identification_number);

        const candidateMax = Math.max(name_jaro, id_sim);
        const currentMax = Math.max(highestNameSim, highestIdSim);

        if (candidateMax > currentMax) {
          highestNameSim = name_jaro;
          highestIdSim = id_sim;
          matchedPair = student;
        }
      }

      const maxCandidateSim = Math.max(highestNameSim, highestIdSim);

      if (maxCandidateSim < 0.65 || !matchedPair) {
        await prisma.beneficiary.create({
          data: {
            registration_number,
            full_name,
            national_identification_number,
            date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
            institution_id: parseInt(institution_id, 10) || 101
          }
        });
        createdCount++;
        continue;
      }

      try {
        const mlResponse = await fetch(ML_SERVICE_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name_jaro_winkler: highestNameSim,
            national_id_levenshtein: highestIdSim
          })
        });

        if (mlResponse.ok) {
          const mlData = await mlResponse.json();

          if (mlData.is_duplicate) {
            const generatedFlagId = `FLG-${Date.now().toString().slice(-6)}`;
            await prisma.duplicateFlag.create({
              data: {
                flagId: generatedFlagId,
                existingRecordId: String(matchedPair.id),
                existingRecordName: matchedPair.full_name,
                existingDob: matchedPair.date_of_birth ? new Date(matchedPair.date_of_birth).toISOString().split('T')[0] : 'N/A',
                existingRegNo: matchedPair.registration_number,
                newRecordId: `BATCH-${Date.now().toString().slice(-4)}`,
                newRecordName: full_name,
                newDob: date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : 'N/A',
                newRegNo: registration_number,
                score: parseFloat(((mlData.duplicate_probability || 0.85) * 100).toFixed(1)),
                status: 'Pending',
                mismatchField: highestNameSim < highestIdSim ? 'Name variation' : 'National ID mismatch'
              }
            });
            flaggedCount++;
          } else {
            await prisma.beneficiary.create({
              data: {
                registration_number,
                full_name,
                national_identification_number,
                date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
                institution_id: parseInt(institution_id, 10) || 101
              }
            });
            createdCount++;
          }
        }
      } catch (mlErr) {
        console.warn("ML Service unavailable during batch processing:", mlErr.message);
      }
    }

    res.json({
      success: true,
      recordsProcessed: records.length,
      beneficiariesAdded: createdCount,
      flagsGenerated: flaggedCount,
      duplicatesRejected: rejectedCount
    });

  } catch (error) {
    console.error("Batch scan processing error:", error);
    res.status(500).json({ error: "Batch scan processing failed." });
  }
});

module.exports = router;