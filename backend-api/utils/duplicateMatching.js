const jaroWinkler = require('jaro-winkler');
const levenshtein = require('fast-levenshtein');

const CANDIDATE_THRESHOLD = 0.60;

function normalizeName(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normalizeNationalId(value) {
  return String(value || '').replace(/\D/g, '');
}

function normalizeDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

function levenshteinSimilarity(left, right, missingValue = 0) {
  const a = String(left || '').trim().toLowerCase();
  const b = String(right || '').trim().toLowerCase();
  if (!a || !b) return missingValue;
  if (a === b) return 1;
  return 1 - levenshtein.get(a, b) / Math.max(a.length, b.length);
}

function compareBeneficiaries(incoming, existing) {
  const name1 = normalizeName(incoming.full_name);
  const name2 = normalizeName(existing.full_name);
  const id1 = normalizeNationalId(incoming.national_identification_number);
  const id2 = normalizeNationalId(existing.national_identification_number);
  const dob1 = normalizeDate(incoming.date_of_birth);
  const dob2 = normalizeDate(existing.date_of_birth);

  const name_jaro_winkler = name1 && name2 ? jaroWinkler(name1, name2) : 0;
  const national_id_levenshtein = levenshteinSimilarity(id1, id2);
  const dob_similarity = dob1 && dob2 ? levenshteinSimilarity(dob1, dob2) : 0.5;

  return {
    name_jaro_winkler: Math.min(1, Math.max(0, name_jaro_winkler)),
    national_id_levenshtein: Math.min(1, Math.max(0, national_id_levenshtein)),
    dob_similarity: Math.min(1, Math.max(0, dob_similarity)),
  };
}

function isCandidate(features) {
  return features.name_jaro_winkler >= CANDIDATE_THRESHOLD ||
    features.national_id_levenshtein >= CANDIDATE_THRESHOLD;
}

function fallbackDecision(features) {
  const isDuplicate = features.name_jaro_winkler >= 0.85 ||
    features.national_id_levenshtein >= 0.90;
  return {
    is_duplicate: isDuplicate,
    duplicate_probability: isDuplicate
      ? Math.max(features.name_jaro_winkler, features.national_id_levenshtein)
      : 0,
    decision_source: 'heuristic_fallback',
  };
}

module.exports = {
  CANDIDATE_THRESHOLD,
  compareBeneficiaries,
  fallbackDecision,
  isCandidate,
  normalizeDate,
  normalizeName,
  normalizeNationalId,
};
