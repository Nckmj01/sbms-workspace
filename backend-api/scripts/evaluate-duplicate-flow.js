/*
 * Evaluate labelled pairs with the same normalization, candidate threshold,
 * features and service fallback used by beneficiary registration.
 * Input: JSON object with records. Each record must contain record_id,
 * reviewed_entity_id (same value for records manually confirmed as one person),
 * and registration fields. All unordered record pairs are generated here,
 * equivalent to comparing each incoming record with all prior records.
 * Set DUPLICATE_EVAL_INPUT and ML_SERVICE_URL.
 */
const fs = require('node:fs');
const path = require('node:path');
const {
  compareBeneficiaries,
  fallbackDecision,
  isCandidate,
} = require('../utils/duplicateMatching');

const inputPath = process.env.DUPLICATE_EVAL_INPUT;
const predictionsOutputPath = process.env.DUPLICATE_EVAL_PREDICTIONS_PATH;
const mlBaseUrl = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '').replace(/\/predict\/duplicate$/, '');
const modelUrl = `${mlBaseUrl}/predict/duplicate`;

function confusion(rows, predictionKey) {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  for (const row of rows) {
    const actual = Number(row.is_duplicate);
    const predicted = Number(row[predictionKey]);
    if (actual === 1 && predicted === 1) tp++;
    else if (actual === 0 && predicted === 1) fp++;
    else if (actual === 0 && predicted === 0) tn++;
    else fn++;
  }
  const safeDiv = (a, b) => b ? a / b : 0;
  const precision = safeDiv(tp, tp + fp);
  const recall = safeDiv(tp, tp + fn);
  return {
    samples: rows.length,
    true_positives: tp,
    false_positives: fp,
    true_negatives: tn,
    false_negatives: fn,
    accuracy: safeDiv(tp + tn, rows.length),
    precision,
    recall,
    f1: safeDiv(2 * precision * recall, precision + recall),
  };
}

async function predict(features) {
  try {
    const response = await fetch(modelUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(features),
    });
    if (!response.ok) return fallbackDecision(features);
    return { ...(await response.json()), decision_source: 'model' };
  } catch (_) {
    return fallbackDecision(features);
  }
}

async function main() {
  if (!inputPath) throw new Error('Set DUPLICATE_EVAL_INPUT to a JSON file of labelled record pairs.');
  const fullPath = path.resolve(inputPath);
  const dataset = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const records = dataset.records;
  if (!Array.isArray(records) || records.length < 2) throw new Error('Evaluation input must contain at least two records in a records array.');
  const recordIds = new Set();
  for (let index = 0; index < records.length; index++) {
    const record = records[index];
    if (!record.record_id || record.reviewed_entity_id === undefined || record.reviewed_entity_id === null) {
      throw new Error(`Record at index ${index} must contain record_id and a human-reviewed reviewed_entity_id.`);
    }
    if (recordIds.has(String(record.record_id))) throw new Error(`Duplicate record_id '${record.record_id}'.`);
    recordIds.add(String(record.record_id));
  }

  const results = [];
  for (let leftIndex = 0; leftIndex < records.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < records.length; rightIndex++) {
      const left = records[leftIndex];
      const right = records[rightIndex];
      const features = compareBeneficiaries(left, right);
      const candidate = isCandidate(features);
      const decision = candidate ? await predict(features) : { is_duplicate: false, decision_source: 'candidate_filter' };
      results.push({
        is_duplicate: String(left.reviewed_entity_id) === String(right.reviewed_entity_id) ? 1 : 0,
        candidate,
        prediction: Boolean(decision.is_duplicate),
        score: candidate ? Number(decision.duplicate_probability ?? 0) : 0,
        decision_source: decision.decision_source,
        features,
      });
    }
  }

  const candidatePairs = results.filter((row) => row.candidate);
  const actualDuplicates = results.filter((row) => row.is_duplicate === 1).length;
  const candidateDuplicates = results.filter((row) => row.is_duplicate === 1 && row.candidate).length;
  const modelScored = candidatePairs.filter((row) => row.decision_source === 'model');
  const fallbackScored = candidatePairs.filter((row) => row.decision_source === 'heuristic_fallback');
  const report = {
    evaluation_scope: 'labelled registration-style record pairs; candidate and feature logic shared with registration',
    record_count: records.length,
    sample_count: results.length,
    candidate_count: candidatePairs.length,
    candidate_coverage: results.length ? candidatePairs.length / results.length : 0,
    candidate_recall: actualDuplicates ? candidateDuplicates / actualDuplicates : null,
    model_scored_count: modelScored.length,
    fallback_scored_count: fallbackScored.length,
    operational_metrics_on_candidates: confusion(candidatePairs, 'prediction'),
    model_metrics_on_model_served_pairs: confusion(modelScored, 'prediction'),
    fallback_metrics_on_service_unavailable_pairs: confusion(fallbackScored, 'prediction'),
    end_to_end_metrics_including_candidate_filter: confusion(results, 'prediction'),
    note: 'Interpret results only for the labelled sample and its sampling design. Include pairs below the candidate threshold to estimate candidate-filter misses.',
  };
  if (predictionsOutputPath) {
    const output = path.resolve(predictionsOutputPath);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify({
      predictions: results.map(({ is_duplicate, candidate, prediction, score, decision_source }) => ({
        is_duplicate, candidate, prediction, score, decision_source,
      })),
    }, null, 2));
    report.predictions_file = output;
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
