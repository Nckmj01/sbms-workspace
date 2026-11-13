const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function seedDatabase() {
  try {
    console.log('Clearing existing database records...')
    // Delete in order of dependency (child tables first)
    await prisma.triageAssessment.deleteMany()
    await prisma.assistanceRecord.deleteMany()
    await prisma.beneficiaryPriority.deleteMany()
    await prisma.communicationPreference.deleteMany()
    await prisma.beneficiary.deleteMany()
    await prisma.duplicateFlag.deleteMany()
    await prisma.activeLearningFeedback.deleteMany()
    await prisma.institution.deleteMany()
    await prisma.location.deleteMany()
    console.log('Database cleared successfully.')

    console.log('Seeding realistic Nairobi sub-locations with terrain elevation, river proximity, and flood risk...')
    const locationsData = [
      {
        county: 'Nairobi',
        sub_county: 'Embakasi South',
        ward: 'Kwa Njenga',
        community: 'Mukuru kwa Njenga',
        risk_level: 'High',
        coordinates: '-1.3142,36.8778',
        elevation_dem: 1612.0,
        distance_to_river_m: 35.0,
        is_flood_zone: true,
        rainfall_avg_mm: 125.4
      },
      {
        county: 'Nairobi',
        sub_county: 'Mathare',
        ward: 'Mabatini',
        community: 'Mathare 4A',
        risk_level: 'High',
        coordinates: '-1.2612,36.8584',
        elevation_dem: 1624.5,
        distance_to_river_m: 42.0,
        is_flood_zone: true,
        rainfall_avg_mm: 130.2
      },
      {
        county: 'Nairobi',
        sub_county: 'Kibra',
        ward: 'Sarang\'ombe',
        community: 'Gatwekera (Kibera)',
        risk_level: 'High',
        coordinates: '-1.3168,36.7825',
        elevation_dem: 1662.0,
        distance_to_river_m: 60.0,
        is_flood_zone: true,
        rainfall_avg_mm: 122.8
      },
      {
        county: 'Nairobi',
        sub_county: 'Langata',
        ward: 'South C',
        community: 'Bellevue / Akiba',
        risk_level: 'High',
        coordinates: '-1.3198,36.8340',
        elevation_dem: 1654.0,
        distance_to_river_m: 210.0,
        is_flood_zone: true,
        rainfall_avg_mm: 118.5
      },
      {
        county: 'Nairobi',
        sub_county: 'Langata',
        ward: 'Nairobi West',
        community: 'Madaraka Estate',
        risk_level: 'Medium',
        coordinates: '-1.3093,36.8127',
        elevation_dem: 1675.0,
        distance_to_river_m: 450.0,
        is_flood_zone: false,
        rainfall_avg_mm: 98.6
      },
      {
        county: 'Nairobi',
        sub_county: 'Starehe',
        ward: 'Nairobi Central',
        community: 'CBD / Railway Area',
        risk_level: 'Low',
        coordinates: '-1.2864,36.8228',
        elevation_dem: 1682.0,
        distance_to_river_m: 650.0,
        is_flood_zone: false,
        rainfall_avg_mm: 85.0
      },
      {
        county: 'Nairobi',
        sub_county: 'Dagoretti North',
        ward: 'Kilimani',
        community: 'Valley Road / Argwings',
        risk_level: 'Low',
        coordinates: '-1.2917,36.7972',
        elevation_dem: 1720.0,
        distance_to_river_m: 950.0,
        is_flood_zone: false,
        rainfall_avg_mm: 82.5
      },
      {
        county: 'Nairobi',
        sub_county: 'Kasarani',
        ward: 'Roysambu',
        community: 'Mirema / Zimmerman',
        risk_level: 'Low',
        coordinates: '-1.2185,36.8785',
        elevation_dem: 1665.0,
        distance_to_river_m: 1200.0,
        is_flood_zone: false,
        rainfall_avg_mm: 79.4
      },
      {
        county: 'Kiambu',
        sub_county: 'Ruiru',
        ward: 'Kahawa Wendani',
        community: 'KU Main Perimeter',
        risk_level: 'Medium',
        coordinates: '-1.1821,36.9272',
        elevation_dem: 1548.0,
        distance_to_river_m: 190.0,
        is_flood_zone: true,
        rainfall_avg_mm: 104.2
      },
      {
        county: 'Nairobi',
        sub_county: 'Langata',
        ward: 'Karen',
        community: 'Karen Plains',
        risk_level: 'Low',
        coordinates: '-1.3210,36.7115',
        elevation_dem: 1792.0,
        distance_to_river_m: 1850.0,
        is_flood_zone: false,
        rainfall_avg_mm: 68.0
      }
    ]

    const locations = []
    for (const locData of locationsData) {
      const loc = await prisma.location.create({ data: locData })
      locations.push(loc)
    }

    console.log('Seeding higher learning institutions...')
    const institutionsData = [
      { name: 'Strathmore University', code: 'STR-01', type: 'University', location_id: locations[4].id, address: 'Ole Sangale Rd, Madaraka', email: 'info@strathmore.edu', lat: -1.3093, lng: 36.8127 },
      { name: 'University of Nairobi', code: 'UON-02', type: 'University', location_id: locations[5].id, address: 'University Way, CBD', email: 'info@uonbi.ac.ke', lat: -1.2798, lng: 36.8163 },
      { name: 'Daystar University', code: 'DAY-03', type: 'University', location_id: locations[6].id, address: 'Valley Road Campus', email: 'info@daystar.ac.ke', lat: -1.2917, lng: 36.7972 },
      { name: 'United States International University', code: 'USIU-04', type: 'University', location_id: locations[7].id, address: 'USIU Road, Off Thika Rd', email: 'info@usiu.ac.ke', lat: -1.2185, lng: 36.8785 },
      { name: 'Kenyatta University', code: 'KU-05', type: 'University', location_id: locations[8].id, address: 'KM 16 Thika Superhighway', email: 'info@ku.ac.ke', lat: -1.1821, lng: 36.9272 },
      { name: 'Technical University of Kenya', code: 'TUK-06', type: 'Technical College', location_id: locations[5].id, address: 'Haile Selassie Avenue', email: 'info@tukenya.ac.ke', lat: -1.2913, lng: 36.8228 }
    ]

    const createdInstitutions = []
    for (const inst of institutionsData) {
      const created = await prisma.institution.create({
        data: {
          name: inst.name,
          code: inst.code,
          type: inst.type,
          address: inst.address,
          latitude: inst.lat,
          longitude: inst.lng,
          location_id: inst.location_id,
          contact_email: inst.email,
          contact_phone: '+254712345678',
          status: 'Active'
        }
      })
      createdInstitutions.push(created)
    }

    console.log('Seeding student beneficiaries across realistic Kenyan vulnerability & flood scenarios...')
    const beneficiariesData = [
      {
        reg: 'STR-2026-001',
        name: 'Nicole Agufana',
        dob: '2005-06-27',
        inst: createdInstitutions[0].id,
        loc: locations[0].id, // Mukuru kwa Njenga (High risk, informal)
        income_index: 1, // HEF Band 1: Extreme need (<5,999 KES/month)
        is_informal_settlement: true,
        commute_dist: 4.8,
        bursary_dep: 3, // Emergency dependence
        displacement_hist: 2,
        tier: 2,
        tier_label: 'Tier 1: Emergency Disbursal',
        confidence: 0.94,
        shap_values: JSON.stringify({
          is_flood_zone: 0.42,
          income_index: 0.38,
          distance_to_river_m: 0.31,
          is_informal_settlement: 0.28,
          elevation_dem: 0.22,
          bursary_dependence: 0.19,
          displacement_history: 0.15
        }),
        top_features: JSON.stringify(['is_flood_zone', 'income_index', 'distance_to_river_m']),
        justification: 'High flash-flood exposure along Ngong River basin in Mukuru coupled with HEF Band 1 economic vulnerability and prior displacement history.'
      },
      {
        reg: 'UON-2026-042',
        name: 'Brian Omondi',
        dob: '2004-03-15',
        inst: createdInstitutions[1].id,
        loc: locations[1].id, // Mathare 4A (High risk, riparian)
        income_index: 1,
        is_informal_settlement: true,
        commute_dist: 6.2,
        bursary_dep: 3,
        displacement_hist: 3,
        tier: 2,
        tier_label: 'Tier 1: Emergency Disbursal',
        confidence: 0.96,
        shap_values: JSON.stringify({
          distance_to_river_m: 0.46,
          is_flood_zone: 0.41,
          income_index: 0.35,
          displacement_history: 0.24,
          is_informal_settlement: 0.22
        }),
        top_features: JSON.stringify(['distance_to_river_m', 'is_flood_zone', 'income_index']),
        justification: 'Riparian proximity (42m) to Mathare River with verified UNOSAT flood inundation polygon and HEF Band 1 bursary dependence.'
      },
      {
        reg: 'STR-2026-089',
        name: 'Eunice Wanjiku',
        dob: '2005-11-20',
        inst: createdInstitutions[0].id,
        loc: locations[3].id, // South C (Flood depression, medium income)
        income_index: 3, // HEF Band 3: Moderate income
        is_informal_settlement: false,
        commute_dist: 3.1,
        bursary_dep: 1,
        displacement_hist: 1,
        tier: 1,
        tier_label: 'Tier 2: Priority Aid',
        confidence: 0.82,
        shap_values: JSON.stringify({
          is_flood_zone: 0.32,
          elevation_dem: 0.25,
          income_index: -0.15,
          commute_distance_km: 0.12
        }),
        top_features: JSON.stringify(['is_flood_zone', 'elevation_dem', 'income_index']),
        justification: 'Severe urban flash-flood vulnerability in South C low-lying basin; partial bursary retention recommended for academic continuity.'
      },
      {
        reg: 'KU-2026-551',
        name: 'Amina Mohamed',
        dob: '2005-01-05',
        inst: createdInstitutions[4].id,
        loc: locations[2].id, // Kibera Gatwekera (High risk informal)
        income_index: 2,
        is_informal_settlement: true,
        commute_dist: 18.5, // Long cross-city transit to KU
        bursary_dep: 2,
        displacement_hist: 1,
        tier: 2,
        tier_label: 'Tier 1: Emergency Disbursal',
        confidence: 0.91,
        shap_values: JSON.stringify({
          commute_distance_km: 0.39,
          is_flood_zone: 0.36,
          is_informal_settlement: 0.29,
          income_index: 0.25
        }),
        top_features: JSON.stringify(['commute_distance_km', 'is_flood_zone', 'is_informal_settlement']),
        justification: 'Severe transit risk across flooded arterial corridors combined with informal settlement dwelling in Kibera.'
      },
      {
        reg: 'USIU-2026-088',
        name: 'Kevin Kiprono',
        dob: '2003-08-10',
        inst: createdInstitutions[3].id,
        loc: locations[7].id, // Roysambu (Low risk upland)
        income_index: 4,
        is_informal_settlement: false,
        commute_dist: 2.4,
        bursary_dep: 0,
        displacement_hist: 0,
        tier: 0,
        tier_label: 'Tier 3: General Support',
        confidence: 0.95,
        shap_values: JSON.stringify({
          is_flood_zone: -0.48,
          distance_to_river_m: -0.38,
          income_index: -0.32,
          elevation_dem: -0.26
        }),
        top_features: JSON.stringify(['is_flood_zone', 'distance_to_river_m', 'income_index']),
        justification: 'High elevation upland terrain outside known flood risk corridors with stable socio-economic baseline.'
      },
      {
        reg: 'DAY-2026-103',
        name: 'Faith Muthoni',
        dob: '2004-09-12',
        inst: createdInstitutions[2].id,
        loc: locations[6].id, // Kilimani (Safe upland)
        income_index: 5, // Band 5: High income
        is_informal_settlement: false,
        commute_dist: 1.5,
        bursary_dep: 0,
        displacement_hist: 0,
        tier: 0,
        tier_label: 'Tier 3: General Support',
        confidence: 0.98,
        shap_values: JSON.stringify({
          elevation_dem: -0.52,
          is_flood_zone: -0.45,
          income_index: -0.41
        }),
        top_features: JSON.stringify(['elevation_dem', 'is_flood_zone', 'income_index']),
        justification: 'Upland terrain (1720m) with zero river proximity risk and self-sufficient economic status.'
      }
    ]

    for (const ben of beneficiariesData) {
      const createdBen = await prisma.beneficiary.create({
        data: {
          registration_number: ben.reg,
          full_name: ben.name,
          national_identification_number: `ID-${Math.floor(10000000 + Math.random() * 90000000)}`,
          date_of_birth: new Date(ben.dob),
          category: 'Student',
          status: 'Active',
          income_index: ben.income_index,
          is_informal_settlement: ben.is_informal_settlement,
          commute_distance_km: ben.commute_dist,
          bursary_dependence: ben.bursary_dep,
          displacement_history: ben.displacement_hist,
          institution_id: ben.inst,
          location_id: ben.loc,
          communication_preference: {
            create: { permitted_channels: 'SMS', consent_status: true }
          },
          priorities: {
            create: {
              priority_category: ben.tier === 2 ? 'High' : ben.tier === 1 ? 'Medium' : 'Low',
              justification: ben.justification,
              review_date: new Date()
            }
          },
          triage_assessments: {
            create: {
              triage_tier: ben.tier,
              tier_label: ben.tier_label,
              confidence: ben.confidence,
              shap_values: ben.shap_values,
              top_features: ben.top_features,
              justification_text: ben.justification,
              model_version: 'XGBoost_Triage_v1',
              is_override: false
            }
          },
          assistance_records: {
            create: {
              assistance_type: ben.tier === 2 ? 'Emergency Cash Transfer' : 'Academic Bursary',
              description: ben.tier === 2 ? 'M-Pesa emergency subsistence stipend for displaced student' : 'Standard semester bursary allocation',
              responsible_officer: 'Emergency_Response_Officer',
              status: ben.tier === 2 ? 'Pending' : 'Completed'
            }
          }
        }
      })
      console.log(`- Created beneficiary: ${createdBen.full_name} (${createdBen.registration_number}) -> ${ben.tier_label}`)
    }

    console.log('Database successfully cleared and re-seeded with realistic Nairobi sub-locations, flood topography, and student vulnerability tiers.')
  } catch (error) {
    console.error('Error seeding database:', error)
  } finally {
    await prisma.$disconnect()
  }
}

seedDatabase()
