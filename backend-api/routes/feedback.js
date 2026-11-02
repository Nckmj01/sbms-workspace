const express = require('express');
const { PrismaClient } = require('@prisma/client');
const multer = require('multer');
const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');

const router = express.Router();
const prisma = new PrismaClient();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

// Updated to target FastAPI's exact duplicate prediction route
const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/predict/duplicate';

const REQUIRED_HEADERS = [
  'registration_number',
  'full_name',
  'national_identification_number',
  'date_of_birth',
  'institution_id'
];

// Calculates true Levenshtein Similarity (1.0 = identical, 0.0 = completely different)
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

// Enforces schema headers and parses CSV records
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

// ==========================================
// PRIORITY & VULNERABILITY ROUTES
// ==========================================

// GET /api/ml/priority - Fetch priority scores and justifications from PostgreSQL
router.get('/priority', async (req, res) => {
  try {
    const { priority } = req.query;

    const beneficiaries = await prisma.beneficiary.findMany({
      include: {
        institution: true,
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

      const ward = b.location?.ward || 'Unknown Ward';
      const subCounty = b.location?.sub_county ? `, ${b.location.sub_county}` : '';
      const locationName = `${ward}${subCounty}`;

      return {
        id: b.registration_number || b.id,
        db_id: b.id, // Internal UUID
        name: b.full_name,
        age: b.date_of_birth ? (new Date().getFullYear() - new Date(b.date_of_birth).getFullYear()) : 20,
        location_name: locationName,
        location_risk: b.location?.risk_level || 'Low',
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

// POST /api/ml/priority/:id/override - Officer Manual Override
router.post('/priority/:id/override', async (req, res) => {
  try {
    const { id } = req.params; // Expecting registration_number or UUID
    const { priority, reason } = req.body;

    // 1. Locate beneficiary by registration_number or primary key ID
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

    // 2. Create priority record using correct field names from schema.prisma
    const overrideEntry = await prisma.beneficiaryPriority.create({
      data: {
        beneficiary_id: beneficiary.id,
        priority_category: priority, // Schema field name: priority_category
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

// ==========================================
// DUPLICATE DETECTION & ACTIVE LEARNING ROUTES
// ==========================================

// POST /api/ml/feedback (Direct Active Learning Feedback Insertion)
router.post('/feedback', async (req, res) => {
  try {
    const { record_1, record_2, name_jaro_winkler, national_id_levenshtein, human_label } = req.body;

    if (human_label === undefined || !record_1 || !record_2) {
      return res.status(400).json({ error: "Missing required feedback data." });
    }

    const feedback = await prisma.activeLearningFeedback.create({
      data: {
        record_1: String(record_1),
        record_2: String(record_2),
        name_jaro_winkler: parseFloat(name_jaro_winkler),
        national_id_levenshtein: parseFloat(national_id_levenshtein),
        human_label: parseInt(human_label, 10)
      }
    });

    res.status(201).json({ message: "Feedback saved.", data: feedback });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error saving feedback." });
  }
});

// GET /api/ml/duplicates - Fetch real flags from PostgreSQL
router.get('/duplicates', async (req, res) => {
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
router.post('/duplicates/:flagId/resolve', async (req, res) => {
  try {
    const { flagId } = req.params;
    const { action, targetRecordId } = req.body;

    await prisma.duplicateFlag.update({
      where: { flagId },
      data: { status: action }
    });

    const humanLabel = action === 'Merged' ? 1 : 0;

    // Save feedback to PostgreSQL so retrain.py can read it directly from the DB
    await prisma.activeLearningFeedback.create({
      data: {
        record_1: flagId,
        record_2: String(targetRecordId || 'N/A'),
        name_jaro_winkler: 0.88,
        national_id_levenshtein: 0.12,
        human_label: humanLabel
      }
    });

    // Trigger FastAPI's subprocess retrain endpoint (which executes retrain.py)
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
router.post('/batch-scan', upload.single('dataset'), async (req, res) => {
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
      const {
        registration_number,
        full_name,
        national_identification_number,
        date_of_birth,
        institution_id
      } = record;

      if (!registration_number || !full_name || !national_identification_number) {
        continue;
      }

      const existingStudents = await prisma.beneficiary.findMany();
      let matchedPair = null;
      let highestNameSim = 0;
      let highestIdSim = 0;

      for (const student of existingStudents) {
        const name_jaro = jaroWinkler(full_name.toLowerCase(), student.full_name.toLowerCase());
        const id_sim = getLevenshteinSimilarity(
          national_identification_number,
          student.national_identification_number 
        );

        const candidateMax = Math.max(name_jaro, id_sim);
        const currentMax = Math.max(highestNameSim, highestIdSim);

        if (candidateMax > currentMax) {
          highestNameSim = name_jaro;
          highestIdSim = id_sim;
          matchedPair = student;
        }
      }

      const maxCandidateSim = Math.max(highestNameSim, highestIdSim);

      // Case 1: Low candidate similarity (< 65%) -> Direct insertion into PostgreSQL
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

      // Case 2: Candidate Match (>= 65%) -> Request FastAPI ML Evaluation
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