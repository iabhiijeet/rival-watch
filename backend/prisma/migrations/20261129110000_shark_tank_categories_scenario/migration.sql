-- AlterTable
ALTER TABLE "SharkTankStartup"
  ADD COLUMN "ideaCategories" TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN "currentScenario" JSONB,
  ADD COLUMN "currentScenarioGeneratedAt" TIMESTAMP(3);
