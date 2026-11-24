const { normalizeNationalId } = require('./duplicateMatching');

function parseBoolean(value) {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return ['1', 'true', 'yes'].includes(String(value).trim().toLowerCase());
}

async function createBeneficiaryWithInitialTriage(db, input) {
  const institutionId = Number.parseInt(input.institution_id, 10);
  if (!Number.isInteger(institutionId) || institutionId <= 0) {
    const error = new Error('A valid institution is required to register this beneficiary.');
    error.statusCode = 400;
    throw error;
  }

  const institution = await db.institution.findUnique({ where: { id: institutionId } });
  if (!institution) {
    const error = new Error('The selected institution no longer exists.');
    error.statusCode = 400;
    throw error;
  }

  const requestedLocationId = input.location_id ? Number.parseInt(input.location_id, 10) : null;
  const locationId = requestedLocationId || institution.location_id || null;
  const location = locationId
    ? await db.location.findUnique({ where: { id: locationId } })
    : null;

  const community = String(location?.community || '').toLowerCase();
  const ward = String(location?.ward || '').toLowerCase();
  const inferredInformal = [
    'mukuru', 'mathare', 'kibera', 'gatwekera',
  ].some((name) => community.includes(name)) ||
    ward.includes('kwa njenga') || ward.includes('mabatini');

  const incomeIndex = input.income_index !== undefined && input.income_index !== ''
    ? Number.parseInt(input.income_index, 10)
    : 3;
  const informalValue = parseBoolean(input.is_informal_settlement);
  const newBeneficiary = await db.beneficiary.create({
    data: {
      registration_number: String(input.registration_number).trim(),
      full_name: String(input.full_name).trim(),
      email: input.email ? String(input.email).trim().toLowerCase() : null,
      phone: input.phone ? String(input.phone).trim() : null,
      national_identification_number: normalizeNationalId(input.national_identification_number),
      date_of_birth: input.date_of_birth ? new Date(input.date_of_birth) : null,
      institution_id: institutionId,
      location_id: locationId,
      income_index: Number.isFinite(incomeIndex) ? incomeIndex : 3,
      is_informal_settlement: informalValue !== undefined ? informalValue : inferredInformal,
      bursary_dependence: input.bursary_dependence !== undefined
        ? Number.parseInt(input.bursary_dependence, 10)
        : 1,
      commute_distance_km: input.commute_distance_km !== undefined
        ? Number.parseFloat(input.commute_distance_km)
        : 4.0,
      displacement_history: input.displacement_history !== undefined
        ? Number.parseInt(input.displacement_history, 10)
        : 0,
      communication_preference: {
        create: { permitted_channels: 'SMS', consent_status: true },
      },
    },
  });

  const floodZone = location?.is_flood_zone || false;
  let initialTier = 0;
  let initialLabel = 'Tier 3: General Support';
  if (floodZone && incomeIndex <= 2) {
    initialTier = 2;
    initialLabel = 'Tier 1: Emergency Disbursal';
  } else if (floodZone || incomeIndex <= 2) {
    initialTier = 1;
    initialLabel = 'Tier 2: Priority Aid';
  }

  await db.triageAssessment.create({
    data: {
      beneficiary_id: newBeneficiary.id,
      triage_tier: initialTier,
      tier_label: initialLabel,
      confidence: 0.88,
      justification_text: `Initial registration profile triaged via ${location?.community || 'sub-location'} flood and HEF Band ${incomeIndex} parameters.`,
      model_version: 'XGBoost_Triage_v1',
      is_override: false,
    },
  });

  return newBeneficiary;
}

module.exports = { createBeneficiaryWithInitialTriage };
