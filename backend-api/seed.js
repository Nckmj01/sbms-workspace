const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // 1. Seed Institutions FIRST (Required for Beneficiary Foreign Key constraints)
  const institutions = [
    { id: 101, name: 'Strathmore University', code: 'SU-001' },
    { id: 102, name: 'University of Nairobi', code: 'UON-002' },
    { id: 103, name: 'Kenyatta University', code: 'KU-003' },
    { id: 104, name: 'Moi University', code: 'MU-004' },
    { id: 105, name: 'Jomo Kenyatta University', code: 'JKUAT-005' },
    { id: 106, name: 'Egerton University', code: 'EU-006' }
  ];

  for (const inst of institutions) {
    await prisma.institution.upsert({
      where: { id: inst.id },
      update: {},
      create: inst
    });
  }
  console.log('Institutions seeded successfully.');

  // 2. Seed Beneficiaries
  const student1 = await prisma.beneficiary.create({
    data: {
      registration_number: "STR-2026-001",
      full_name: "John Doe",
      national_identification_number: "ID-98765432",
      date_of_birth: new Date("2000-05-15"),
      institution_id: 101
    }
  });

  const student2 = await prisma.beneficiary.create({
    data: {
      registration_number: "STR-2026-002",
      full_name: "Jane Smith",
      national_identification_number: "ID-12345678",
      date_of_birth: new Date("2001-08-22"),
      institution_id: 101
    }
  });

  console.log('Beneficiaries seeded successfully.');

  // 3. Inject dummy Active Learning feedback record
  await prisma.activeLearningFeedback.create({
    data: {
      record_1: student1.id,
      record_2: student2.id,
      name_jaro_winkler: 0.45,
      national_id_levenshtein: 0.12,
      human_label: 0
    }
  });

  // 4. Seed initial Pending Duplicate Flags for testing MOD-02 & MOD-04
  const sampleFlags = [
    {
      flagId: 'FLG-1001',
      existingRecordId: student1.id,
      existingRecordName: 'John Doe',
      existingDob: '2000-05-15',
      existingRegNo: 'STR-2026-001',
      newRecordId: 'TEMP-5081',
      newRecordName: 'John Doeh',
      newDob: '2000-05-15',
      newRegNo: 'STR-2026-001',
      score: 94.0,
      status: 'Pending',
      mismatchField: 'Name spelling variation'
    },
    {
      flagId: 'FLG-1002',
      existingRecordId: student2.id,
      existingRecordName: 'Jane Smith',
      existingDob: '2001-08-22',
      existingRegNo: 'STR-2026-002',
      newRecordId: 'TEMP-5082',
      newRecordName: 'Smith Jane',
      newDob: '2001-08-22',
      newRegNo: 'STR-2026-099',
      score: 88.5,
      status: 'Pending',
      mismatchField: 'Inverted first & last name'
    }
  ];

  for (const flag of sampleFlags) {
    await prisma.duplicateFlag.upsert({
      where: { flagId: flag.flagId },
      update: {},
      create: flag
    });
  }

  console.log('Duplicate flags seeded successfully.');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });