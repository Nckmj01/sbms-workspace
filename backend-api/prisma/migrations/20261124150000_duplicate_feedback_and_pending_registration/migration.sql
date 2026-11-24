ALTER TABLE "ActiveLearningFeedback"
  ADD COLUMN "duplicateFlagId" TEXT,
  ADD COLUMN "dob_similarity" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  ADD COLUMN "review_action" TEXT NOT NULL DEFAULT 'Legacy feedback',
  ADD COLUMN "reviewedBy" TEXT;

CREATE UNIQUE INDEX "ActiveLearningFeedback_duplicateFlagId_key"
  ON "ActiveLearningFeedback"("duplicateFlagId");

ALTER TABLE "DuplicateFlag"
  ADD COLUMN "newRecordData" JSONB,
  ADD COLUMN "matchFeatures" JSONB,
  ADD COLUMN "modelVersion" TEXT,
  ADD COLUMN "decisionSource" TEXT,
  ADD COLUMN "resolutionNote" TEXT,
  ADD COLUMN "reviewedBy" TEXT,
  ADD COLUMN "resolvedAt" TIMESTAMP(3);

CREATE TABLE "DuplicateModelArtifact" (
  "id" TEXT NOT NULL,
  "version" TEXT NOT NULL,
  "modelBytes" BYTEA NOT NULL,
  "metrics" JSONB NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DuplicateModelArtifact_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DuplicateModelArtifact_version_key"
  ON "DuplicateModelArtifact"("version");
CREATE INDEX "DuplicateModelArtifact_isActive_createdAt_idx"
  ON "DuplicateModelArtifact"("isActive", "createdAt");
