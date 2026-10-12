-- CreateTable
CREATE TABLE "Beneficiary" (
    "id" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "national_identification_number" TEXT,
    "date_of_birth" TIMESTAMP(3),
    "institution_id" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Beneficiary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActiveLearningFeedback" (
    "id" TEXT NOT NULL,
    "record_1" TEXT NOT NULL,
    "record_2" TEXT NOT NULL,
    "name_jaro_winkler" DOUBLE PRECISION NOT NULL,
    "national_id_levenshtein" DOUBLE PRECISION NOT NULL,
    "human_label" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActiveLearningFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Beneficiary_registration_number_key" ON "Beneficiary"("registration_number");
