BEGIN;
ALTER TABLE "Device"
  ADD COLUMN "assignedTo" TEXT,
  ADD COLUMN "assignmentReference" TEXT,
  ADD COLUMN "assignedAt" TIMESTAMP(3);
ALTER TABLE "InventoryMovement"
  ADD COLUMN "recipient" TEXT,
  ADD COLUMN "batchId" TEXT;
CREATE INDEX "InventoryMovement_batchId_idx" ON "InventoryMovement"("batchId");
CREATE TYPE "PhysicalCountStatus" AS ENUM ('OPEN', 'CLOSED', 'CANCELLED');
CREATE TABLE "PhysicalCount" (
  "id" TEXT NOT NULL,
  "locationId" TEXT NOT NULL,
  "locationName" TEXT NOT NULL,
  "openKey" TEXT,
  "status" "PhysicalCountStatus" NOT NULL DEFAULT 'OPEN',
  "expected" JSONB NOT NULL,
  "readings" JSONB NOT NULL,
  "changes" JSONB,
  "expectedCount" INTEGER NOT NULL,
  "verifiedCount" INTEGER NOT NULL DEFAULT 0,
  "exceptionCount" INTEGER NOT NULL DEFAULT 0,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT NOT NULL,
  "createdByName" TEXT NOT NULL,
  "closedById" TEXT,
  "closedByName" TEXT,
  "closingNotes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "closedAt" TIMESTAMP(3),
  CONSTRAINT "PhysicalCount_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PhysicalCount_openKey_key" ON "PhysicalCount"("openKey");
CREATE INDEX "PhysicalCount_locationId_createdAt_idx" ON "PhysicalCount"("locationId", "createdAt");
CREATE INDEX "PhysicalCount_status_createdAt_idx" ON "PhysicalCount"("status", "createdAt");
COMMIT;
