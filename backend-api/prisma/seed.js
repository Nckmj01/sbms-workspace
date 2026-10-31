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

    console.log('Seeding locations...')
    const locations = await Promise.all([
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Westlands', ward: 'Parklands', community: 'Avenue Park' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Langata', ward: 'Karen', community: 'Langata South' } }),
      prisma.location.create({ data: { county: 'Nairobi', sub_county: 'Dagoretti North', ward: 'Kilimani', community: 'Valley Road' } }),
      prisma.location.create({ data: { county: 'Mombasa', sub_county: 'Mvita', ward: 'Tononoka', community: 'Old Town' } }),
      prisma.location.create({ data: { county: 'Uasin Gishu', sub_county: 'Eldoret East', ward: 'Kapsaret', community: 'University Ward' } })
    ])

    console.log('Seeding 10 institutions...')
    const institutionsData = [
      { name: 'Strathmore University', code: 'STR-01', type: 'University', location_id: locations[2].id, email: 'info@strathmore.edu' },
      { name: 'University of Nairobi', code: 'UON-02', type: 'University', location_id: locations[0].id, email: 'info@uonbi.ac.ke' },
      { name: 'Daystar University', code: 'DAY-03', type: 'University', location_id: locations[1].id, email: 'info@daystar.ac.ke' },
      { name: 'United States International University', code: 'USIU-04', type: 'University', location_id: locations[1].id, email: 'info@usiu.ac.ke' },
      { name: 'Kenyatta University', code: 'KU-05', type: 'University', location_id: locations[0].id, email: 'info@ku.ac.ke' },
      { name: 'Technical University of Kenya', code: 'TUK-06', type: 'Technical College', location_id: locations[0].id, email: 'info@tukenya.ac.ke' },
      { name: 'Riara University', code: 'RUA-07', type: 'University', location_id: locations[2].id, email: 'info@riarauniversity.ac.ke' },
      { name: 'Mount Kenya University', code: 'MKU-08', type: 'University', location_id: locations[4].id, email: 'info@mku.ac.ke' },
      { name: 'Pwani University', code: 'PWU-09', type: 'University', location_id: locations[3].id, email: 'info@pwani.ac.ke' },
      { name: 'Zetech University', code: 'ZET-10', type: 'University', location_id: locations[0].id, email: 'info@zetech.ac.ke' }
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

    console.log('Database successfully cleared and re-seeded with 10 institutions and sample beneficiaries.')
  } catch (error) {
    console.error('Error seeding database:', error)
  } finally {
    await prisma.$disconnect()
  }
}

seedDatabase()