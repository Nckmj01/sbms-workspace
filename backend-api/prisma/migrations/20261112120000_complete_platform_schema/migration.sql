-- Bring a fresh database created by the initial migration up to the current
-- Prisma schema. The original migration only created Beneficiary and
-- ActiveLearningFeedback; keep their existing data and add the missing schema.

CREATE TABLE "Location" (
    "id" SERIAL NOT NULL,
    "county" TEXT NOT NULL,
    "sub_county" TEXT NOT NULL,
    "ward" TEXT NOT NULL,
    "risk_level" TEXT NOT NULL DEFAULT 'Low',
    "community" TEXT,
    "coordinates" TEXT,
    "elevation_dem" DOUBLE PRECISION,
    "distance_to_river_m" DOUBLE PRECISION,
    "is_flood_zone" BOOLEAN NOT NULL DEFAULT false,
    "rainfall_avg_mm" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Institution" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" TEXT,
    "address" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "location_id" INTEGER,
    "contact_email" TEXT,
    "contact_phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'Active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Beneficiary"
    ADD COLUMN "category" TEXT NOT NULL DEFAULT 'Student',
    ADD COLUMN "status" TEXT NOT NULL DEFAULT 'Active',
    ADD COLUMN "income_index" INTEGER,
    ADD COLUMN "is_informal_settlement" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "commute_distance_km" DOUBLE PRECISION,
    ADD COLUMN "bursary_dependence" INTEGER,
    ADD COLUMN "displacement_history" INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN "location_id" INTEGER;

CREATE TABLE "TriageAssessment" (
    "id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "triage_tier" INTEGER NOT NULL,
    "tier_label" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "shap_values" TEXT,
    "top_features" TEXT,
    "justification_text" TEXT,
    "model_version" TEXT NOT NULL DEFAULT 'XGBoost_Triage_v1',
    "is_override" BOOLEAN NOT NULL DEFAULT false,
    "override_reason" TEXT,
    "override_officer" TEXT,
    "assessed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TriageAssessment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BeneficiaryPriority" (
    "id" SERIAL NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "priority_category" TEXT NOT NULL,
    "justification" TEXT,
    "review_date" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BeneficiaryPriority_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AssistanceRecord" (
    "id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "assistance_type" TEXT NOT NULL,
    "description" TEXT,
    "responsible_officer" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "date_provided" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AssistanceRecord_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CommunicationPreference" (
    "id" TEXT NOT NULL,
    "beneficiary_id" TEXT NOT NULL,
    "permitted_channels" TEXT NOT NULL DEFAULT 'SMS',
    "consent_status" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CommunicationPreference_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "record_reference" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DuplicateFlag" (
    "id" SERIAL NOT NULL,
    "flagId" TEXT NOT NULL,
    "existingRecordId" TEXT NOT NULL,
    "existingRecordName" TEXT NOT NULL,
    "existingDob" TEXT NOT NULL,
    "existingRegNo" TEXT NOT NULL,
    "newRecordId" TEXT NOT NULL,
    "newRecordName" TEXT NOT NULL,
    "newDob" TEXT NOT NULL,
    "newRegNo" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Pending',
    "mismatchField" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DuplicateFlag_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Institution_code_key" ON "Institution"("code");
CREATE UNIQUE INDEX "CommunicationPreference_beneficiary_id_key" ON "CommunicationPreference"("beneficiary_id");
CREATE UNIQUE INDEX "DuplicateFlag_flagId_key" ON "DuplicateFlag"("flagId");

ALTER TABLE "Institution"
    ADD CONSTRAINT "Institution_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "Location"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Beneficiary"
    ADD CONSTRAINT "Beneficiary_institution_id_fkey"
    FOREIGN KEY ("institution_id") REFERENCES "Institution"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Beneficiary"
    ADD CONSTRAINT "Beneficiary_location_id_fkey"
    FOREIGN KEY ("location_id") REFERENCES "Location"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "TriageAssessment"
    ADD CONSTRAINT "TriageAssessment_beneficiary_id_fkey"
    FOREIGN KEY ("beneficiary_id") REFERENCES "Beneficiary"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BeneficiaryPriority"
    ADD CONSTRAINT "BeneficiaryPriority_beneficiary_id_fkey"
    FOREIGN KEY ("beneficiary_id") REFERENCES "Beneficiary"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AssistanceRecord"
    ADD CONSTRAINT "AssistanceRecord_beneficiary_id_fkey"
    FOREIGN KEY ("beneficiary_id") REFERENCES "Beneficiary"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CommunicationPreference"
    ADD CONSTRAINT "CommunicationPreference_beneficiary_id_fkey"
    FOREIGN KEY ("beneficiary_id") REFERENCES "Beneficiary"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
