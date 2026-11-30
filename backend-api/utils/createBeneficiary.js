
const { normalizeNationalId } = require('./duplicateMatching');
const { ML_SERVICE_URL } = require('../config/serviceUrls');

function parseBoolean(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes'].includes(String(value).trim().toLowerCase());
}

function parseNumber(value, fallback, parser = Number) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = parser(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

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
      model_version: 'RuleBased_Fallback_v1',
      justification: 'The ML service was unavailable. This tier was assigned using the rule-based fallback assessment.'
    };
  }

  if (score >= 9) {
    return {
      tier: 1,
      tier_label: 'Tier 2: Priority Aid',
      confidence: 0.80,
      model_version: 'RuleBased_Fallback_v1',
      justification: 'The ML service was unavailable. This tier was assigned using the rule-based fallback assessment.'
    };
  }

  return {
    tier: 0,
    tier_label: 'Tier 3: General Support',
    confidence: 0.90,
    model_version: 'RuleBased_Fallback_v1',
    justification: 'The ML service was unavailable. This tier was assigned using the rule-based fallback assessment.'
  };
}

async function createBeneficiaryWithInitialTriage(db, input) {
  const institutionId = Number.parseInt(input.institution_id, 10);

  if (!Number.isInteger(institutionId) || institutionId <= 0) {
    const error = new Error('A valid institution is required to register this beneficiary.');
    error.statusCode = 400;
    throw error;
  }

  const institution = await db.institution.findUnique({
    where: { id: institutionId }
  });

  if (!institution) {
    const error = new Error('The selected institution no longer exists.');
    error.statusCode = 400;
    throw error;
  }

  const requestedLocationId = input.location_id
    ? Number.parseInt(input.location_id, 10)
    : null;

  const locationId = requestedLocationId || institution.location_id || null;

  const location = locationId
    ? await db.location.findUnique({ where: { id: locationId } })
    : null;

  const community = String(location?.community || '').toLowerCase();
  const ward = String(location?.ward || '').toLowerCase();

  const inferredInformal = [
    'mukuru',
    'mathare',
    'kibera',
    'gatwekera'
  ].some(name => community.includes(name)) ||
    ward.includes('kwa njenga') ||
    ward.includes('mabatini');

  const incomeIndex = parseNumber(input.income_index, 3, Number.parseInt);
  const informalValue = parseBoolean(input.is_informal_settlement);
  const isInformalSettlement = informalValue !== undefined
    ? informalValue
    : inferredInformal;

  const bursaryDependence = parseNumber(
    input.bursary_dependence,
    1,
    Number.parseInt
  );

  const commuteDistance = parseNumber(
    input.commute_distance_km,
    4.0,
    Number.parseFloat
  );

  const displacementHistory = parseNumber(
    input.displacement_history,
    0,
    Number.parseInt
  );

  const beneficiaryData = {
    registration_number: String(input.registration_number).trim(),
    full_name: String(input.full_name).trim(),
    email: input.email ? String(input.email).trim().toLowerCase() : null,
    phone: input.phone ? String(input.phone).trim() : null,
    national_identification_number: normalizeNationalId(
      input.national_identification_number
    ),
    date_of_birth: input.date_of_birth
      ? new Date(input.date_of_birth)
      : null,
    institution_id: institutionId,
    location_id: locationId,
    income_index: incomeIndex,
    is_informal_settlement: isInformalSettlement,
    bursary_dependence: bursaryDependence,
    commute_distance_km: commuteDistance,
    displacement_history: displacementHistory,
    communication_preference: {
      create: {
        permitted_channels: 'SMS',
        consent_status: true
      }
    }
  };

  const features = {
    income_index: incomeIndex,
    is_informal_settlement: isInformalSettlement ? 1 : 0,
    bursary_dependence: bursaryDependence,
    commute_distance_km: commuteDistance,
    displacement_history: displacementHistory,
    elevation_dem: location?.elevation_dem ?? 1660.0,
    distance_to_river_m: location?.distance_to_river_m ?? 500.0,
    is_flood_zone: location?.is_flood_zone ? 1 : 0,
    rainfall_mm: location?.rainfall_avg_mm ?? 90.0,
    assistance_history_count: 0
  };

  let prediction;

  try {
    const mlResponse = await fetch(`${ML_SERVICE_URL}/predict/triage`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(features)
    });

    if (!mlResponse.ok) {
      throw new Error(`ML service returned status ${mlResponse.status}`);
    }

    prediction = await mlResponse.json();

    if (
      !Number.isInteger(prediction.tier) ||
      ![0, 1, 2].includes(prediction.tier) ||
      typeof prediction.confidence !== 'number' ||
      !prediction.tier_label ||
      !prediction.model_version
    ) {
      throw new Error('ML service returned an invalid triage prediction.');
    }

    prediction.justification =
      'Initial beneficiary assessment generated by the XGBoost triage model.';
  } catch (error) {
    console.warn(
      'XGBoost unavailable during registration. Using rule-based fallback:',
      error.message
    );

    prediction = calculateFallbackTriage(features);
  }

  const newBeneficiary = await db.$transaction(async tx => {
    const beneficiary = await tx.beneficiary.create({
      data: beneficiaryData
    });

    await tx.triageAssessment.create({
      data: {
        beneficiary_id: beneficiary.id,
        triage_tier: prediction.tier,
        tier_label: prediction.tier_label,
        confidence: prediction.confidence,
        justification_text: prediction.justification,
        model_version: prediction.model_version,
        is_override: false
      }
    });

    return beneficiary;
  });

  return newBeneficiary;
}

module.exports = { createBeneficiaryWithInitialTriage };
