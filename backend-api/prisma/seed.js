const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function seedDatabase() {
  try {
    console.log('Clearing existing database records...')
    // Delete in order of dependency (child tables first)
    await prisma.assistanceRecord.deleteMany()
    await prisma.beneficiaryPriority.deleteMany()
    await prisma.communicationPreference.deleteMany()
    await prisma.beneficiary.deleteMany()
    await prisma.duplicateFlag.deleteMany()
    await prisma.activeLearningFeedback.deleteMany()
    await prisma.institution.deleteMany()
    await prisma.location.deleteMany()
    console.log('Database cleared successfully.')

   console.log('Seeding accurate locations with real coordinates and risk levels...')
    const locations = await Promise.all([
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Langata', ward: 'Nairobi West', community: 'Madaraka', risk_level: 'Medium', coordinates: '-1.3093,36.8127' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Starehe', ward: 'Central', community: 'CBD', risk_level: 'Low', coordinates: '-1.2798,36.8163' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Dagoretti North', ward: 'Kilimani', community: 'Valley Road', risk_level: 'Medium', coordinates: '-1.2917,36.7972' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Kasarani', ward: 'Roysambu', community: 'Muthaiga North', risk_level: 'Low', coordinates: '-1.2185,36.8785' } }),
      prisma.location.create({ data: { county: 'Kiambu', sub_county: 'Ruiru', ward: 'Kahawa Wendani', community: 'KU Main', risk_level: 'High', coordinates: '-1.1821,36.9272' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Starehe', ward: 'Central', community: 'Haile Selassie', risk_level: 'Medium', coordinates: '-1.2913,36.8228' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Langata', ward: 'Nairobi West', community: 'Nyayo Highrise', risk_level: 'Low', coordinates: '-1.3113,36.8105' } }),
      prisma.location.create({ data: { county: 'Kiambu', sub_county: 'Thika Town', ward: 'Township', community: 'General Kago', risk_level: 'Medium', coordinates: '-1.0456,37.0734' } }),
      prisma.location.create({ data: { county: 'Kilifi', sub_county: 'Kilifi North', ward: 'Sokoni', community: 'Kilifi Town', risk_level: 'High', coordinates: '-3.6190,39.8450' } }),
      prisma.location.create({ data: { county: 'Kiambu', sub_county: 'Ruiru', ward: 'Ruiru', community: 'Ruiru Town', risk_level: 'Low', coordinates: '-1.1444,36.9734' } })
    ])

    console.log('Seeding 10 accurately mapped institutions...')
    const institutionsData = [
      { name: 'Strathmore University', code: 'STR-01', type: 'University', location_id: locations[0].id, email: 'info@strathmore.edu' },
      { name: 'University of Nairobi', code: 'UON-02', type: 'University', location_id: locations[1].id, email: 'info@uonbi.ac.ke' },
      { name: 'Daystar University', code: 'DAY-03', type: 'University', location_id: locations[2].id, email: 'info@daystar.ac.ke' },
      { name: 'United States International University', code: 'USIU-04', type: 'University', location_id: locations[3].id, email: 'info@usiu.ac.ke' },
      { name: 'Kenyatta University', code: 'KU-05', type: 'University', location_id: locations[4].id, email: 'info@ku.ac.ke' },
      { name: 'Technical University of Kenya', code: 'TUK-06', type: 'Technical College', location_id: locations[5].id, email: 'info@tukenya.ac.ke' },
      { name: 'Riara University', code: 'RUA-07', type: 'University', location_id: locations[6].id, email: 'info@riarauniversity.ac.ke' },
      { name: 'Mount Kenya University', code: 'MKU-08', type: 'University', location_id: locations[7].id, email: 'info@mku.ac.ke' },
      { name: 'Pwani University', code: 'PWU-09', type: 'University', location_id: locations[8].id, email: 'info@pwani.ac.ke' },
      { name: 'Zetech University', code: 'ZET-10', type: 'University', location_id: locations[9].id, email: 'info@zetech.ac.ke' }
    ]

    const createdInstitutions = []
    for (const inst of institutionsData) {
      const created = await prisma.institution.create({
        data: {
          name: inst.name,
          code: inst.code,
          type: inst.type,
          location_id: inst.location_id,
          contact_email: inst.email,
          contact_phone: '+254712345678',
          status: 'Active'
        }
      })
      createdInstitutions.push(created)
    }

    console.log('Seeding sample beneficiaries...')
    const beneficiariesData = [
      { reg: 'STR-2026-001', name: 'Nicole Agufana', dob: '2005-06-27', inst: createdInstitutions[0].id, loc: locations[2].id },
      { reg: 'UON-2026-042', name: 'Brian Omondi', dob: '2004-03-15', inst: createdInstitutions[1].id, loc: locations[0].id },
      { reg: 'DAY-2026-103', name: 'Eunice Wanjiku', dob: '2005-11-20', inst: createdInstitutions[2].id, loc: locations[1].id },
      { reg: 'USIU-2026-088', name: 'Kevin Kiprono', dob: '2003-08-10', inst: createdInstitutions[3].id, loc: locations[1].id },
      { reg: 'KU-2026-551', name: 'Amina Mohamed', dob: '2005-01-05', inst: createdInstitutions[4].id, loc: locations[0].id }
    ]

    for (const ben of beneficiariesData) {
      await prisma.beneficiary.create({
        data: {
          registration_number: ben.reg,
          full_name: ben.name,
          national_identification_number: `ID-${Math.floor(10000000 + Math.random() * 90000000)}`,
          date_of_birth: new Date(ben.dob),
          category: 'Student',
          status: 'Active',
          institution_id: ben.inst,
          location_id: ben.loc,
          communication_preference: {
            create: { permitted_channels: 'SMS', consent_status: true }
          },
          assistance_records: {
            create: {
              assistance_type: 'Financial',
              description: 'Initial semester allocation',
              responsible_officer: 'System_Admin',
              status: 'Completed'
            }
          }
        }
      })
    }

    console.log('Database successfully cleared and re-seeded with risk levels, institutions, and sample beneficiaries.')
  } catch (error) {
    console.error('Error seeding database:', error)
  } finally {
    await prisma.$disconnect()
  }
}

seedDatabase()