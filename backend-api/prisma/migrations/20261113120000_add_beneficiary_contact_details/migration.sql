ALTER TABLE "Beneficiary"
ADD COLUMN "email" TEXT,
ADD COLUMN "phone" TEXT;

CREATE UNIQUE INDEX "Beneficiary_email_key" ON "Beneficiary"("email");
