const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Inject dummy beneficiary records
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

  // Inject a dummy Active Learning feedback record
  const feedback = await prisma.activeLearningFeedback.create({
    data: {
      record_1: student1.id,
      record_2: student2.id,
      name_jaro_winkler: 0.45,
      national_id_levenshtein: 0.12,
      human_label: 0
    }
  });

  console.log("✅ Successfully seeded database with test beneficiaries and feedback.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });