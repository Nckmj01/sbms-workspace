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
  'full_name',
  'email',
  'phone',
  'national_identification_number',
  'date_of_birth',
  'institution_id',
  'location_id',
  'income_index',
  'bursary_dependence',
  'displacement_history',
];
const OPTIONAL_HEADERS = ['registration_number', 'is_informal_settlement', 'commute_distance_km'];

/* ----------------------------------------------------------------- */
/* Helper utilities -------------------------------------------------- */
/* CSV and JSON parsing for complete registration-form records. */
function parseCSV(csvText) {
  const clean = csvText.replace(/^\uFEFF/, '');
  const records = [];
  let record = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < clean.length; index++) {
    const char = clean[index];
    if (char === '"') {
      if (quoted && clean[index + 1] === '"') {
        field += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      record.push(field.trim());
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && clean[index + 1] === '\n') index++;
      record.push(field.trim());
      if (record.some(value => value !== '')) records.push(record);
      record = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (quoted) return { error: 'CSV contains an unclosed quoted field.' };
  if (field !== '' || record.length) {
    record.push(field.trim());
    if (record.some(value => value !== '')) records.push(record);
  }
  if (records.length < 2) return { error: 'CSV file is empty or missing data rows.' };

  const headers = records[0].map(h => h.trim().toLowerCase());
  if (new Set(headers).size !== headers.length) return { error: 'CSV contains duplicate column headers.' };
  const missing = REQUIRED_HEADERS.filter(h => !headers.includes(h));
  if (missing.length) return { error: `Invalid CSV schema. Missing required columns: ${missing.join(', ')}.` };

  const rows = [];
  for (let i = 1; i < records.length; i++) {
    const values = records[i];
    if (values.length !== headers.length) {
      return { error: `CSV row ${i + 1} has ${values.length} values; expected ${headers.length}.` };
    }
    const obj = {};
    headers.forEach((h, idx) => (obj[h] = values[idx]));
    obj._source_row = i + 1;
    rows.push(obj);
  }
  return { rows };
}

function parseDataset(file) {
  const filename = String(file.originalname || '').toLowerCase();
  const content = file.buffer.toString('utf-8');
  if (filename.endsWith('.json')) {
    try {
      const parsed = JSON.parse(content);
      const rows = Array.isArray(parsed) ? parsed : parsed?.records;
      if (!Array.isArray(rows) || rows.length === 0) {
        return { error: 'JSON must be a non-empty array of registration records or an object with a non-empty records array.' };
      }
      return { rows: rows.map((row, index) => ({ ...row, _source_row: index + 1 })) };
    } catch (error) {
      return { error: `Invalid JSON file: ${error.message}` };
    }
  }
  if (!filename.endsWith('.csv')) return { error: 'Upload a CSV or JSON file.' };
  return parseCSV(content);
}

function validateBatchRow(row, rowNumber) {
  const errors = [];
  const requiredText = ['full_name', 'email', 'phone', 'national_identification_number', 'date_of_birth'];
  for (const key of requiredText) {
    if (row[key] === undefined || row[key] === null || String(row[key]).trim() === '') {
      errors.push(`${key} is required`);
    }
  }

  const email = String(row.email || '').trim().toLowerCase();
  if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.push('email must be valid');
  const nationalId = String(row.national_identification_number || '').replace(/\D/g, '');
  if (row.national_identification_number && !nationalId) errors.push('national_identification_number must contain digits');

  const dob = String(row.date_of_birth || '').trim();
  if (dob && (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || Number.isNaN(Date.parse(`${dob}T00:00:00Z`)) || new Date(`${dob}T00:00:00Z`).toISOString().slice(0, 10) !== dob)) {
    errors.push('date_of_birth must be a valid YYYY-MM-DD date');
  }
  if (dob && /^\d{4}-\d{2}-\d{2}$/.test(dob) && dob > new Date().toISOString().slice(0, 10)) {
    errors.push('date_of_birth cannot be in the future');
  }

  const integerFields = [
    ['institution_id', 1, Number.MAX_SAFE_INTEGER],
    ['location_id', 1, Number.MAX_SAFE_INTEGER],
    ['income_index', 1, 5],
    ['bursary_dependence', 0, 3],
    ['displacement_history', 0, 3],
  ];
  const parsed = {};
  for (const [key, minimum, maximum] of integerFields) {
    const value = row[key];
    const number = value === undefined || value === null || String(value).trim() === '' ? NaN : Number(value);
    if (!Number.isInteger(number) || number < minimum || number > maximum) {
      errors.push(`${key} is required and must be an integer from ${minimum} to ${maximum}`);
    } else {
      parsed[key] = number;
    }
  }

  let isInformalSettlement;
  if (row.is_informal_settlement !== undefined && row.is_informal_settlement !== null && String(row.is_informal_settlement).trim() !== '') {
    const value = typeof row.is_informal_settlement === 'boolean'
      ? String(row.is_informal_settlement)
      : String(row.is_informal_settlement).trim().toLowerCase();
    if (['true', '1', 'yes'].includes(value)) isInformalSettlement = true;
    else if (['false', '0', 'no'].includes(value)) isInformalSettlement = false;
    else errors.push('is_informal_settlement must be true/false, yes/no, or 1/0');
  }
  let commuteDistance;
  if (row.commute_distance_km !== undefined && row.commute_distance_km !== null && String(row.commute_distance_km).trim() !== '') {
    commuteDistance = Number(row.commute_distance_km);
    if (!Number.isFinite(commuteDistance) || commuteDistance < 0) {
      errors.push('commute_distance_km must be a non-negative number');
    }
  }

  const normalized = {
    registration_number: String(row.registration_number || '').trim(),
    full_name: String(row.full_name || '').trim(),
    email,
    phone: String(row.phone || '').trim(),
    national_identification_number: nationalId,
    date_of_birth: dob,
    ...parsed,
  };
  if (isInformalSettlement !== undefined) normalized.is_informal_settlement = isInformalSettlement;
  if (commuteDistance !== undefined && Number.isFinite(commuteDistance)) normalized.commute_distance_km = commuteDistance;
  if (errors.length) return { error: `Row ${rowNumber}: ${errors.join('; ')}.` };
  return { row: normalized };
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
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
      await tx.batchScanPairAudit.updateMany({
        where: { flagId },
        data: {
          humanLabel: action === 'Confirmed Duplicate' ? 1 : action === 'Kept Both' ? 0 : null,
          reviewAction: action,
          reviewNote: resolutionNote || null,
          reviewedBy: reviewerId,
          reviewedAt: new Date(),
        },
      });
      const batchPairAudit = await tx.batchScanPairAudit.findUnique({
        where: { flagId },
        select: { incomingBatchRecordId: true },
      });
      if (batchPairAudit) {
        await tx.batchScanInputRecord.update({
          where: { id: batchPairAudit.incomingBatchRecordId },
          data: {
            status: action,
            ...(createdBeneficiary ? { beneficiaryId: createdBeneficiary.id } : {}),
          },
        });
      }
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
    let batchRunId = null;
    try {
      if (!req.file) return res.status(400).json({ error: 'No registration dataset file was uploaded.' });

      const { rows, error } = parseDataset(req.file);
      if (error) return res.status(400).json({ error });

      // Validate the complete batch before writing any records, so a partial
      // import cannot silently omit required registration or triage values.
      const validRows = [];
      const rowErrors = [];
      for (let index = 0; index < rows.length; index++) {
        const sourceRow = rows[index]._source_row || index + 1;
        const result = validateBatchRow(rows[index], sourceRow);
        if (result.error) rowErrors.push(result.error);
        else validRows.push({ ...result.row, _source_row: sourceRow });
      }

      const registrationNumbers = new Set();
      for (const row of validRows) {
        if (row.registration_number) {
          if (registrationNumbers.has(row.registration_number)) {
            rowErrors.push(`Row ${row._source_row}: registration_number is repeated in this file.`);
          }
          registrationNumbers.add(row.registration_number);
          if (await prisma.beneficiary.findUnique({ where: { registration_number: row.registration_number } })) {
            rowErrors.push(`Row ${row._source_row}: registration_number already exists.`);
          }
        }
        if (!(await prisma.institution.findUnique({ where: { id: row.institution_id } }))) {
          rowErrors.push(`Row ${row._source_row}: institution_id ${row.institution_id} does not exist.`);
        }
        if (!(await prisma.location.findUnique({ where: { id: row.location_id } }))) {
          rowErrors.push(`Row ${row._source_row}: location_id ${row.location_id} does not exist.`);
        }
      }
      if (rowErrors.length) {
        return res.status(400).json({
          error: 'The batch was not imported. Correct the following row errors and upload it again.',
          rowErrors,
        });
      }

      // Use the same registration-number pattern as the individual registration flow.
      const reservedRegistrationNumbers = new Set(validRows.map(row => row.registration_number).filter(Boolean));
      const generateRegistrationNumber = async () => {
        const year = new Date().getFullYear();
        for (let attempt = 0; attempt < 100; attempt++) {
          const candidate = `STR-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
          if (reservedRegistrationNumbers.has(candidate)) continue;
          if (await prisma.beneficiary.findUnique({ where: { registration_number: candidate } })) continue;
          reservedRegistrationNumbers.add(candidate);
          return candidate;
        }
        throw new Error('Could not allocate a unique registration number for the batch.');
      };

      const completeAudit = ['true', '1', 'yes'].includes(String(req.body.audit_all_pairs || '').trim().toLowerCase());
      const batchRun = await prisma.batchScanRun.create({
        data: {
          sourceFileName: req.file.originalname || 'registration-batch',
          completeAudit,
          recordCount: validRows.length,
        },
      });
      batchRunId = batchRun.id;

      let added = 0;
      let flagged = 0;
      let comparisonCount = 0;

      // Compare every uploaded row against the beneficiaries that existed
      // before this batch started. Newly added rows must not become match
      // candidates for later rows from the same file.
      const allStudents = await prisma.beneficiary.findMany();

      for (let index = 0; index < validRows.length; index++) {
        const rec = validRows[index];
        const registration_number = rec.registration_number || await generateRegistrationNumber();
        const { full_name, national_identification_number, date_of_birth, institution_id } = rec;
        const inputSnapshot = { ...rec, registration_number };
        delete inputSnapshot._source_row;
        const batchInput = await prisma.batchScanInputRecord.create({
          data: {
            batchRunId,
            rowNumber: rec._source_row || index + 1,
            registrationNumber: registration_number,
            recordData: inputSnapshot,
          },
        });

        // Apply the registration candidate threshold and model features.
        let wasFlagged = false;
        for (const stu of allStudents) {
          const features = compareBeneficiaries(rec, stu);
          const candidate = isCandidate(features);
          let decision = { is_duplicate: false, duplicate_probability: 0, decision_source: 'candidate_filter' };

          if (candidate) {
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
          }

          const auditBase = {
            batchRunId,
            incomingBatchRecordId: batchInput.id,
            existingRecordId: String(stu.id),
            existingRegistrationNumber: stu.registration_number,
            existingFullName: stu.full_name,
            existingNationalId: stu.national_identification_number || null,
            existingDateOfBirth: stu.date_of_birth ? new Date(stu.date_of_birth).toISOString().split('T')[0] : null,
            nameJaroWinkler: features.name_jaro_winkler,
            nationalIdLevenshtein: features.national_id_levenshtein,
            dobSimilarity: features.dob_similarity,
            candidate,
            prediction: Boolean(decision.is_duplicate),
            score: Number(decision.duplicate_probability ?? 0),
            decisionSource: decision.decision_source || (candidate ? 'model' : 'candidate_filter'),
            modelVersion: decision.model_version || null,
          };
          comparisonCount++;

          if (!decision.is_duplicate) {
            await prisma.batchScanPairAudit.create({ data: auditBase });
            continue;
          }

          if (!wasFlagged) {
            const flagId = `FLG-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
            const pendingRecord = { ...rec, registration_number };
            delete pendingRecord._source_row;
            await prisma.$transaction(async (tx) => {
              await tx.duplicateFlag.create({
                data: {
                flagId,
                existingRecordId: String(stu.id),
                existingRecordName: stu.full_name,
                existingDob: stu.date_of_birth ? new Date(stu.date_of_birth).toISOString().split('T')[0] : 'N/A',
                existingRegNo: stu.registration_number,
                newRecordId: `BATCH-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
                newRecordName: full_name,
                newDob: date_of_birth,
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
              await tx.batchScanPairAudit.create({ data: { ...auditBase, flagId } });
              await tx.batchScanInputRecord.update({
                where: { id: batchInput.id },
                data: { flagId, status: 'Flagged' },
              });
            });
            flagged++;
            wasFlagged = true;
            if (!completeAudit) break;
          } else {
            // Complete-audit mode scores and records later candidate pairs for
            // evaluation, while the live queue still receives only its first flag.
            await prisma.batchScanPairAudit.create({ data: auditBase });
          }
        }

        if (wasFlagged) continue;
        const recordForCreation = { ...rec, registration_number, full_name, institution_id };
        delete recordForCreation._source_row;
        const beneficiary = await prisma.$transaction((tx) => createBeneficiaryWithInitialTriage(tx, recordForCreation));
        await prisma.batchScanInputRecord.update({
          where: { id: batchInput.id },
          data: { beneficiaryId: beneficiary.id, status: 'Added' },
        });
        added++;
      }

      await prisma.batchScanRun.update({
        where: { id: batchRunId },
        data: {
          status: 'Completed',
          comparisonCount,
          addedCount: added,
          flaggedCount: flagged,
          completedAt: new Date(),
        },
      });

      res.json({
        success: true,
        auditRunId: batchRunId,
        completeAudit,
        recordsProcessed: rows.length,
        comparisonsLogged: comparisonCount,
        beneficiariesAdded: added,
        flagsGenerated: flagged,
        duplicatesRejected: 0,
        registrationNumbersGenerated: validRows.filter(row => !row.registration_number).length,
      });
    } catch (e) {
      if (batchRunId) {
        await prisma.batchScanRun.update({
          where: { id: batchRunId },
          data: { status: 'Failed', completedAt: new Date() },
        }).catch((auditError) => console.error('Could not mark batch audit run as failed:', auditError));
      }
      console.error('Batch scan error:', e);
      res.status(500).json({ error: e.message || 'Batch scan failed.' });
    }
  }
);

router.get('/batch-scan/:runId/audit',
  checkJwt,
  authorizeRoles('System Admin', 'Registration Officer'),
  async (req, res) => {
    try {
      const run = await prisma.batchScanRun.findUnique({
        where: { id: req.params.runId },
        include: {
          inputRecords: true,
          pairAudits: {
            include: { incomingBatchRecord: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      });
      if (!run) return res.status(404).json({ error: 'Batch audit run was not found.' });

      const inputById = new Map(run.inputRecords.map(record => [record.id, record]));
      const pairs = run.pairAudits.map((pair) => {
        const incoming = inputById.get(pair.incomingBatchRecordId);
        const data = incoming?.recordData || {};
        return {
          pair_audit_id: pair.id,
          batch_run_id: run.id,
          batch_status: run.status,
          complete_audit: run.completeAudit,
          row_number: incoming?.rowNumber ?? null,
          incoming_record_id: incoming?.beneficiaryId || incoming?.id || null,
          incoming_registration_number: data.registration_number || incoming?.registrationNumber || '',
          incoming_full_name: data.full_name || '',
          incoming_email: data.email || '',
          incoming_phone: data.phone || '',
          incoming_national_identification_number: data.national_identification_number || '',
          incoming_date_of_birth: data.date_of_birth || '',
          incoming_institution_id: data.institution_id ?? '',
          incoming_location_id: data.location_id ?? '',
          incoming_income_index: data.income_index ?? '',
          incoming_bursary_dependence: data.bursary_dependence ?? '',
          incoming_displacement_history: data.displacement_history ?? '',
          incoming_is_informal_settlement: data.is_informal_settlement ?? '',
          incoming_commute_distance_km: data.commute_distance_km ?? '',
          existing_record_id: pair.existingRecordId,
          existing_registration_number: pair.existingRegistrationNumber,
          existing_full_name: pair.existingFullName,
          existing_national_identification_number: pair.existingNationalId || '',
          existing_date_of_birth: pair.existingDateOfBirth || '',
          name_jaro_winkler: pair.nameJaroWinkler,
          national_id_levenshtein: pair.nationalIdLevenshtein,
          dob_similarity: pair.dobSimilarity,
          candidate: pair.candidate,
          prediction: pair.prediction ? 1 : 0,
          score: pair.score,
          decision_source: pair.decisionSource,
          model_version: pair.modelVersion || '',
          flag_id: pair.flagId || '',
          review_action: pair.reviewAction || '',
          human_label: pair.humanLabel ?? '',
          review_note: pair.reviewNote || '',
          reviewer_id: pair.reviewedBy || '',
          reviewed_at: pair.reviewedAt?.toISOString() || '',
          review_weight: 1,
        };
      });

      const format = String(req.query.format || 'csv').toLowerCase();
      if (format === 'json') {
        return res.json({
          batch_run_id: run.id,
          status: run.status,
          record_count: run.recordCount,
          comparison_count: run.comparisonCount,
          pairs,
        });
      }
      if (format !== 'csv') return res.status(400).json({ error: 'Format must be csv or json.' });

      const headers = Object.keys(pairs[0] || {
        pair_audit_id: '', batch_run_id: '', batch_status: '', complete_audit: '', row_number: '', incoming_record_id: '', incoming_registration_number: '',
        incoming_full_name: '', incoming_email: '', incoming_phone: '',
        incoming_national_identification_number: '', incoming_date_of_birth: '',
        incoming_institution_id: '', incoming_location_id: '', incoming_income_index: '', incoming_bursary_dependence: '',
        incoming_displacement_history: '', incoming_is_informal_settlement: '', incoming_commute_distance_km: '',
        existing_record_id: '', existing_registration_number: '', existing_full_name: '',
        existing_national_identification_number: '', existing_date_of_birth: '',
        name_jaro_winkler: '', national_id_levenshtein: '', dob_similarity: '', candidate: '',
        prediction: '', score: '', decision_source: '', model_version: '', flag_id: '', review_action: '',
        human_label: '', review_note: '', reviewer_id: '', reviewed_at: '', review_weight: '',
      });
      const csv = [headers.map(csvCell).join(','), ...pairs.map(pair => headers.map(header => csvCell(pair[header])).join(','))].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="batch_scan_audit_${run.id}.csv"`);
      return res.send(`\uFEFF${csv}`);
    } catch (error) {
      console.error('Batch scan audit export failed:', error);
      return res.status(500).json({ error: 'Could not export the batch scan audit.' });
    }
  }
);

module.exports = router;
