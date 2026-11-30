-- AlterTable
ALTER TABLE "SharkTankStartup"
  ADD COLUMN "competitorAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "competitorLastError" TEXT;
