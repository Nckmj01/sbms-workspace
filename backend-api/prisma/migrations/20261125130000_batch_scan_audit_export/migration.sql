CREATE TABLE "BatchScanRun" (
  "id" TEXT NOT NULL,
  "sourceFileName" TEXT NOT NULL,
  "completeAudit" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL DEFAULT 'Processing',
  "recordCount" INTEGER NOT NULL,
  "comparisonCount" INTEGER NOT NULL DEFAULT 0,
  "addedCount" INTEGER NOT NULL DEFAULT 0,
  "flaggedCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "BatchScanRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BatchScanInputRecord" (
  "id" TEXT NOT NULL,
  "batchRunId" TEXT NOT NULL,
  "rowNumber" INTEGER NOT NULL,
  "registrationNumber" TEXT NOT NULL,
  "recordData" JSONB NOT NULL,
  "beneficiaryId" TEXT,
  "flagId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Processing',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BatchScanInputRecord_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BatchScanInputRecord_batchRunId_fkey"
    FOREIGN KEY ("batchRunId") REFERENCES "BatchScanRun"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "BatchScanPairAudit" (
  "id" TEXT NOT NULL,
  "batchRunId" TEXT NOT NULL,
  "incomingBatchRecordId" TEXT NOT NULL,
  "existingRecordId" TEXT NOT NULL,
  "existingRegistrationNumber" TEXT NOT NULL,
  "existingFullName" TEXT NOT NULL,
  "existingNationalId" TEXT,
  "existingDateOfBirth" TEXT,
  "nameJaroWinkler" DOUBLE PRECISION NOT NULL,
  "nationalIdLevenshtein" DOUBLE PRECISION NOT NULL,
  "dobSimilarity" DOUBLE PRECISION NOT NULL,
  "candidate" BOOLEAN NOT NULL,
  "prediction" BOOLEAN NOT NULL,
  "score" DOUBLE PRECISION NOT NULL,
  "decisionSource" TEXT NOT NULL,
  "modelVersion" TEXT,
  "flagId" TEXT,
  "humanLabel" INTEGER,
  "reviewAction" TEXT,
  "reviewNote" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BatchScanPairAudit_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BatchScanPairAudit_batchRunId_fkey"
    FOREIGN KEY ("batchRunId") REFERENCES "BatchScanRun"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BatchScanPairAudit_incomingBatchRecordId_fkey"
    FOREIGN KEY ("incomingBatchRecordId") REFERENCES "BatchScanInputRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "BatchScanPairAudit_humanLabel_check"
    CHECK ("humanLabel" IS NULL OR "humanLabel" IN (0, 1))
);

CREATE UNIQUE INDEX "BatchScanInputRecord_batchRunId_rowNumber_key"
  ON "BatchScanInputRecord"("batchRunId", "rowNumber");
CREATE INDEX "BatchScanInputRecord_registrationNumber_idx"
  ON "BatchScanInputRecord"("registrationNumber");
CREATE INDEX "BatchScanRun_createdAt_idx"
  ON "BatchScanRun"("createdAt");
CREATE UNIQUE INDEX "BatchScanPairAudit_flagId_key"
  ON "BatchScanPairAudit"("flagId");
CREATE INDEX "BatchScanPairAudit_batchRunId_candidate_idx"
  ON "BatchScanPairAudit"("batchRunId", "candidate");
CREATE INDEX "BatchScanPairAudit_incomingBatchRecordId_idx"
  ON "BatchScanPairAudit"("incomingBatchRecordId");
CREATE INDEX "BatchScanPairAudit_existingRecordId_idx"
  ON "BatchScanPairAudit"("existingRecordId");
