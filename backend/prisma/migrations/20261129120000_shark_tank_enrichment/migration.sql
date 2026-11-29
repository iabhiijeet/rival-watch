-- AlterTable
ALTER TABLE "SharkTankStartup"
  ADD COLUMN "enrichmentAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "enrichmentLastError" TEXT;

-- CreateTable
CREATE TABLE "SharkTankEnrichment" (
    "id" TEXT NOT NULL,
    "startupId" TEXT NOT NULL,
    "profile" JSONB NOT NULL,
    "rawAnswer" TEXT,
    "evidence" JSONB,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SharkTankEnrichment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SharkTankEnrichment_startupId_key" ON "SharkTankEnrichment"("startupId");

-- CreateIndex
CREATE INDEX "SharkTankEnrichment_generatedAt_idx" ON "SharkTankEnrichment"("generatedAt");

-- AddForeignKey
ALTER TABLE "SharkTankEnrichment" ADD CONSTRAINT "SharkTankEnrichment_startupId_fkey" FOREIGN KEY ("startupId") REFERENCES "SharkTankStartup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
