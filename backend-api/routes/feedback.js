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

const { ML_DUPLICATE_URL } = require('../config/serviceUrls');
const REQUIRED_HEADERS = [
  'registration_number',
  'full_name',
  'national_identification_number',
  'date_of_birth',
  'institution_id'
];

/* ----------------------------------------------------------------- */
/* Helper utilities -------------------------------------------------- */
function levenshteinSimilarity(a, b) {
  if (!a || !b) return 0;
  const s1 = String(a).toLowerCase().trim();
  const s2 = String(b).toLowerCase().trim();
  if (s1 === s2) return 1;
  const dist = levenshtein.get(s1, s2);
  const max = Math.max(s1.length, s2.length);
  return max === 0 ? 1 : 1 - dist / max;
}

/* Combine name, ID and DOB similarity into ONE score (0‑1) */
function calcSimilarity(record, student) {
  const nameScore = jaroWinkler(record.full_name.toLowerCase(), student.full_name.toLowerCase());
  const idScore   = levenshteinSimilarity(record.national_identification_number, student.national_identification_number);

  // DOB similarity – treat missing DOB as neutral (0.5)
  const dob1 = record.date_of_birth ? new Date(record.date_of_birth).toISOString().split('T')[0] : null;
  const dob2 = student.date_of_birth ? new Date(student.date_of_birth).toISOString().split('T')[0] : null;
  const dobScore = (dob1 && dob2) ? levenshteinSimilarity(dob1, dob2) : 0.5;

  // Weighted average (you can tweak the weights if desired)
  return (nameScore + idScore + dobScore) / 3;
}

/* CSV parsing (kept identical to your original version) */
function parseCSV(csvText) {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean.split(/\r?\n/).filter(l => l.trim().length);
  if (lines.length < 2) return { error: "CSV file is empty or missing data rows." };

  const headers = lines[0].split(',').map(h => h.trim().replace(/^\"|\"$/g, '').toLowerCase());
  const missing = REQUIRED_HEADERS.filter(h => !headers.includes(h));
  if (missing.length) return { error: `Invalid schema headers. Missing: ${missing.join(', ')}` };

  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim().replace(/^\"|\"$/g, ''));
    if (values.length === headers.length) {
      const obj = {};
      headers.forEach((h, idx) => (obj[h] = values[idx]));
      rows.push(obj);
    }
  }
  return { rows };
}

/* ----------------------------------------------------------------- */
/* Routes ----------------------------------------------------------- */

// GET /api/ml/duplicates
router.get('/duplicates', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), async (req, res) => {
  try {
    const { threshold } = req.query;
    const where = { status: 'Pending' };
    if (threshold === '80') where.score = { gte: 80 };
    if (threshold === '90') where.score = { gte: 90 };

    const flags = await prisma.duplicateFlag.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });

    res.json(flags);
  } catch (error) {
    console.error('Error fetching duplicate queue:', error);
    res.status(500).json({ error: 'Failed to fetch duplicate queue from database.' });
  }
});

router.post('/duplicates/:flagId/resolve', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), async (req, res) => {
  const allowedActions = new Set(['Merged', 'Kept Both', 'Rejected']);
  const { action } = req.body;

  if (!allowedActions.has(action)) {
    return res.status(400).json({ error: 'Action must be Merged, Kept Both, or Rejected.' });
  }

  try {
    const { flagId } = req.params;
    const existingFlag = await prisma.duplicateFlag.findUnique({ where: { flagId } });
    if (!existingFlag) return res.status(404).json({ error: `Duplicate flag '${flagId}' not found.` });

    const updatedFlag = await prisma.duplicateFlag.update({
      where: { flagId },
      data: { status: action }
    });

    res.json({ success: true, data: updatedFlag });
  } catch (error) {
    console.error('Error resolving duplicate flag:', error);
    res.status(500).json({ error: 'Failed to resolve duplicate flag.' });
  }
});

router.post('/batch-scan',
  checkJwt,
  authorizeRoles('System Admin', 'Registration Officer'),
  upload.single('dataset'),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "No CSV file uploaded." });

      const { rows, error } = parseCSV(req.file.buffer.toString('utf-8'));
      if (error) return res.status(400).json({ error });

      // Institution fallback (used when the supplied ID is bad)
      const fallbackInst = await prisma.institution.findFirst();
      const fallbackInstId = fallbackInst ? fallbackInst.id : 1;

      let added = 0, flagged = 0, rejected = 0;

      for (const rec of rows) {
        const { registration_number, full_name, national_identification_number, date_of_birth, institution_id } = rec;
        if (!registration_number || !full_name || !national_identification_number) continue;

        // ----- Resolve institution id -----
        let instId = parseInt(institution_id, 10);
        if (isNaN(instId) || instId <= 0) {
          instId = fallbackInstId;
        } else {
          const exists = await prisma.institution.findUnique({ where: { id: instId } });
          if (!exists) instId = fallbackInstId;
        }

        // ----- Find best match -----
        const allStudents = await prisma.beneficiary.findMany();
        let bestScore = 0;
        let matchedStudent = null;

        for (const stu of allStudents) {
          const score = calcSimilarity(rec, stu);
          if (score > bestScore) {
            bestScore = score;
            matchedStudent = stu;
          }
        }

        // ----- Decision: duplicate or new? -----
        if (bestScore < 0.65 || !matchedStudent) {
          // No confident match → treat as a new beneficiary
          const exists = await prisma.beneficiary.findUnique({ where: { registration_number } });
          if (!exists) {
            await prisma.beneficiary.create({
              data: {
                registration_number,
                full_name,
                national_identification_number,
                date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
                institution_id: instId
              }
            });
            added++;
          }
          continue; // move to next CSV row
        }

        // ----- Duplicate handling (with optional ML fallback) -----
        let isDuplicate = false, dupProb = 0.85;

        try {
          const mlRes = await fetch(ML_DUPLICATE_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name_jaro_winkler: Math.min(1, Math.max(0, jaroWinkler(full_name.toLowerCase(), matchedStudent.full_name.toLowerCase()))),
              national_id_levenshtein: Math.min(1, Math.max(0, levenshteinSimilarity(national_identification_number, matchedStudent.national_identification_number)))
            })
          });

          if (mlRes.ok) {
            const mlData = await mlRes.json();
            isDuplicate = Boolean(mlData.is_duplicate);
            dupProb = typeof mlData.duplicate_probability === 'number' ? mlData.duplicate_probability : 0.85;
          } else {
            // Simple heuristic fallback – use our own similarity score
            if (bestScore >= 0.85) {
              isDuplicate = true;
              dupProb = bestScore;
            }
          }
        } catch (_) {
          // If ML service is unreachable, fall back to heuristic
          if (bestScore >= 0.85) {
            isDuplicate = true;
            dupProb = bestScore;
          }
        }

        if (isDuplicate) {
          const flagId = `FLG-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
          await prisma.duplicateFlag.create({
            data: {
              flagId,
              existingRecordId: String(matchedStudent.id),
              existingRecordName: matchedStudent.full_name,
              existingDob: matchedStudent.date_of_birth
                ? new Date(matchedStudent.date_of_birth).toISOString().split('T')[0]
                : 'N/A',
              existingRegNo: matchedStudent.registration_number,
              newRecordId: `BATCH-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
              newRecordName: full_name,
              newDob: date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : 'N/A',
              newRegNo: registration_number,
              score: parseFloat((dupProb * 100).toFixed(1)),
              status: 'Pending',
              mismatchField: bestScore === jaroWinkler(full_name.toLowerCase(), matchedStudent.full_name.toLowerCase())
                ? 'Name variation' : 'National ID mismatch'
            }
          });
          flagged++;
        } else {
          // No duplicate after ML/hueristic → treat as new
          const exists = await prisma.beneficiary.findUnique({ where: { registration_number } });
          if (!exists) {
            await prisma.beneficiary.create({
              data: {
                registration_number,
                full_name,
                national_identification_number,
                date_of_birth: date_of_birth ? new Date(date_of_birth) : null,
                institution_id: instId
              }
            });
            added++;
          }
        }
      }

      // ----- Final response (your UI already shows a toast) -----
      res.json({
        success: true,
        recordsProcessed: rows.length,
        beneficiariesAdded: added,
        flagsGenerated: flagged,
        duplicatesRejected: rejected
      });
    } catch (e) {
      console.error("Batch‑scan error:", e);
      res.status(500).json({ error: e.message || "Batch scan failed." });
    }
  }
);

module.exports = router;
