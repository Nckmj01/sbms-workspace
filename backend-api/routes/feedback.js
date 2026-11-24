const express = require('express');
const { PrismaClient } = require('@prisma/client');
const multer = require('multer');
const { auth } = require('express-oauth2-jwt-bearer');
const { authorizeRoles } = require('../middleware/authRbac');
const { compareBeneficiaries, isCandidate, fallbackDecision } = require('../utils/duplicateMatching');
const { createBeneficiaryWithInitialTriage } = require('../utils/createBeneficiary');

const router = express.Router();
const prisma = new PrismaClient();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const checkJwt = auth({
  audience: process.env.AUTH0_AUDIENCE || 'http://localhost:3000',
  issuerBaseURL: process.env.AUTH0_ISSUER_BASE_URL || 'https://dev-pontlaifk12m6bqz.us.auth0.com'
});

const { ML_DUPLICATE_URL, ML_SERVICE_URL } = require('../config/serviceUrls');
const REQUIRED_HEADERS = [
  'registration_number',
  'full_name',
  'national_identification_number',
  'date_of_birth',
  'institution_id'
];

/* ----------------------------------------------------------------- */
/* Helper utilities -------------------------------------------------- */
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
    const existingIds = [...new Set(flags.map((flag) => flag.existingRecordId))];
    const existingRecords = await prisma.beneficiary.findMany({
      where: { id: { in: existingIds } },
      select: {
        id: true,
        full_name: true,
        national_identification_number: true,
        date_of_birth: true,
        email: true,
        phone: true,
        registration_number: true,
      },
    });
    const recordsById = new Map(existingRecords.map((record) => [record.id, record]));
    res.json(flags.map((flag) => ({ ...flag, existingRecord: recordsById.get(flag.existingRecordId) || null })));
  } catch (error) {
    console.error('Error fetching duplicate queue:', error);
    res.status(500).json({ error: 'Failed to fetch duplicate queue from database.' });
  }
});

router.post('/duplicates/retrain', checkJwt, authorizeRoles('System Admin'), async (_req, res) => {
  try {
    const retrainToken = process.env.ML_RETRAIN_TOKEN;
    if (!retrainToken) {
      return res.status(503).json({ error: 'Reviewed-pair retraining is not configured on the hosting services.' });
    }
    const response = await fetch(`${ML_SERVICE_URL}/api/ml/retrain/duplicate`, {
      method: 'POST',
      headers: { 'x-ml-retrain-token': retrainToken },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      return res.status(response.status).json({
        error: result.detail || result.error || 'Reviewed-pair retraining could not be completed.',
      });
    }
    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Duplicate-model retraining request failed:', error);
    res.status(502).json({ error: 'The machine-learning service could not run reviewed-pair retraining.' });
  }
});

router.post('/duplicates/:flagId/resolve', checkJwt, authorizeRoles('System Admin', 'Registration Officer'), async (req, res) => {
  const allowedActions = new Set(['Confirmed Duplicate', 'Kept Both', 'Rejected']);
  const { action } = req.body;
  const resolutionNote = String(req.body.resolution_note || '').trim();

  if (!allowedActions.has(action)) {
    return res.status(400).json({ error: 'Action must be Confirmed Duplicate, Kept Both, or Rejected.' });
  }
  if (action === 'Rejected' && !resolutionNote) {
    return res.status(400).json({ error: 'A reason is required when rejecting a registration.' });
  }
  if (resolutionNote.length > 500) {
    return res.status(400).json({ error: 'The review note must be 500 characters or fewer.' });
  }

  try {
    const { flagId } = req.params;
    const reviewerId = req.auth?.payload?.sub || null;
    const result = await prisma.$transaction(async (tx) => {
      const existingFlag = await tx.duplicateFlag.findUnique({ where: { flagId } });
      if (!existingFlag) {
        const error = new Error(`Duplicate flag '${flagId}' not found.`);
        error.statusCode = 404;
        throw error;
      }
      if (existingFlag.status !== 'Pending') {
        const error = new Error('This duplicate flag has already been resolved.');
        error.statusCode = 409;
        throw error;
      }

      let createdBeneficiary = null;
      if (action === 'Kept Both') {
        if (!existingFlag.newRecordData) {
          const error = new Error('This older flag does not contain the pending registration details, so it cannot be admitted as a new beneficiary.');
          error.statusCode = 409;
          throw error;
        }
        createdBeneficiary = await createBeneficiaryWithInitialTriage(tx, existingFlag.newRecordData);
      }

      if (action === 'Confirmed Duplicate' || action === 'Kept Both') {
        const features = existingFlag.matchFeatures || {};
        const requiredFeatures = ['name_jaro_winkler', 'national_id_levenshtein', 'dob_similarity'];
        if (requiredFeatures.some((key) => typeof features[key] !== 'number')) {
          const error = new Error('This flag does not contain the model features required for learning feedback.');
          error.statusCode = 409;
          throw error;
        }
        await tx.activeLearningFeedback.upsert({
          where: { duplicateFlagId: flagId },
          create: {
            duplicateFlagId: flagId,
            record_1: existingFlag.existingRecordId,
            record_2: createdBeneficiary?.id || existingFlag.newRegNo,
            name_jaro_winkler: features.name_jaro_winkler,
            national_id_levenshtein: features.national_id_levenshtein,
            dob_similarity: features.dob_similarity,
            human_label: action === 'Confirmed Duplicate' ? 1 : 0,
            review_action: action,
            reviewedBy: reviewerId,
          },
          update: {},
        });
      }

      const updatedFlag = await tx.duplicateFlag.update({
        where: { flagId },
        data: {
          status: action,
          resolutionNote: resolutionNote || null,
          reviewedBy: reviewerId,
          resolvedAt: new Date(),
          newRecordData: null,
        },
      });
      await tx.auditLog.create({
        data: {
          user_id: reviewerId || 'unknown',
          action: `DUPLICATE_REVIEW_${action.toUpperCase().replace(/\s+/g, '_')}`,
          record_reference: flagId,
        },
      });
      return { updatedFlag, createdBeneficiary };
    });

    res.json({
      success: true,
      data: result.updatedFlag,
      createdBeneficiary: result.createdBeneficiary,
      feedbackRecorded: action === 'Confirmed Duplicate' || action === 'Kept Both',
      modelRetraining: 'Feedback recorded for the next supervised retraining run.',
    });
  } catch (error) {
    console.error('Error resolving duplicate flag:', error);
    res.status(error.statusCode || (error.code === 'P2002' ? 409 : 500)).json({
      error: error.code === 'P2002'
        ? 'The kept-both registration conflicts with an existing email or registration number.'
        : error.message || 'Failed to resolve duplicate flag.',
    });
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

        // Use the same candidate threshold, field normalization, and model features as registration.
        const allStudents = await prisma.beneficiary.findMany();
        let wasFlagged = false;
        for (const stu of allStudents) {
          const features = compareBeneficiaries(rec, stu);
          if (!isCandidate(features)) continue;

          let decision;
          try {
            const mlRes = await fetch(ML_DUPLICATE_URL, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(features),
            });
            decision = mlRes.ok ? { ...(await mlRes.json()), decision_source: 'model' } : fallbackDecision(features);
          } catch (_) {
            decision = fallbackDecision(features);
          }

          if (!decision.is_duplicate) continue;

          const flagId = `FLG-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
          const pendingRecord = {
            registration_number,
            full_name: String(full_name).trim(),
            email: rec.email || null,
            phone: rec.phone || null,
            national_identification_number: rec.national_identification_number,
            date_of_birth: date_of_birth || null,
            institution_id: instId,
            location_id: rec.location_id || null,
          };
          await prisma.duplicateFlag.create({
            data: {
              flagId,
              existingRecordId: String(stu.id),
              existingRecordName: stu.full_name,
              existingDob: stu.date_of_birth ? new Date(stu.date_of_birth).toISOString().split('T')[0] : 'N/A',
              existingRegNo: stu.registration_number,
              newRecordId: `BATCH-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
              newRecordName: full_name,
              newDob: date_of_birth ? new Date(date_of_birth).toISOString().split('T')[0] : 'N/A',
              newRegNo: registration_number,
              newRecordData: pendingRecord,
              matchFeatures: features,
              modelVersion: decision.model_version || null,
              decisionSource: decision.decision_source,
              score: parseFloat(((decision.duplicate_probability ?? 0.85) * 100).toFixed(1)),
              status: 'Pending',
              mismatchField: features.name_jaro_winkler < features.national_id_levenshtein
                ? 'Name variation' : 'National ID mismatch',
            },
          });
          flagged++;
          wasFlagged = true;
          break;
        }

        if (wasFlagged) continue;
        const exists = await prisma.beneficiary.findUnique({ where: { registration_number } });
        if (!exists) {
          await prisma.$transaction((tx) => createBeneficiaryWithInitialTriage(tx, {
            ...rec,
            registration_number,
            full_name,
            institution_id: instId,
          }));
          added++;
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
