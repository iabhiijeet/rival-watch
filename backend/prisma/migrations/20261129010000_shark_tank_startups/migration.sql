-- CreateTable
CREATE TABLE "SharkTankStartup" (
    "id" TEXT NOT NULL,
    "startupName" TEXT NOT NULL,
    "season" INTEGER NOT NULL,
    "episodeNumber" INTEGER,
    "pitchNumber" INTEGER,
    "seasonStart" TIMESTAMP(3),
    "seasonEnd" TIMESTAMP(3),
    "originalAirDate" TIMESTAMP(3),
    "episodeTitle" TEXT,
    "anchor" TEXT,
    "industry" TEXT,
    "businessDescription" TEXT,
    "companyWebsite" TEXT,
    "startedIn" INTEGER,
    "foundersCity" TEXT,
    "foundersState" TEXT,
    "yearlyRevenueLakhs" DOUBLE PRECISION,
    "monthlySalesLakhs" DOUBLE PRECISION,
    "grossMargin" DOUBLE PRECISION,
    "netMargin" DOUBLE PRECISION,
    "ebitda" DOUBLE PRECISION,
    "cashBurn" TEXT,
    "skus" INTEGER,
    "hasPatents" BOOLEAN,
    "bootstrapped" BOOLEAN,
    "originalAskLakhs" DOUBLE PRECISION,
    "askEquity" DOUBLE PRECISION,
    "requestedValuation" DOUBLE PRECISION,
    "receivedOffer" BOOLEAN,
    "acceptedOffer" BOOLEAN,
    "dealAmountLakhs" DOUBLE PRECISION,
    "dealEquity" DOUBLE PRECISION,
    "dealDebtLakhs" DOUBLE PRECISION,
    "debtInterest" DOUBLE PRECISION,
    "dealValuation" DOUBLE PRECISION,
    "sharks" JSONB,
    "dealConditions" BOOLEAN,
    "royaltyDeal" BOOLEAN,
    "advisoryEquity" DOUBLE PRECISION,
    "guestInvestorName" TEXT,
    "allGuestNames" TEXT,
    "discoveredCompetitors" JSONB,
    "competitorsGeneratedAt" TIMESTAMP(3),
    "sourceUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SharkTankStartup_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SharkTankStartup_startupName_idx" ON "SharkTankStartup"("startupName");

-- CreateIndex
CREATE INDEX "SharkTankStartup_industry_idx" ON "SharkTankStartup"("industry");

-- CreateIndex
CREATE INDEX "SharkTankStartup_season_idx" ON "SharkTankStartup"("season");

-- CreateIndex
CREATE INDEX "SharkTankStartup_acceptedOffer_idx" ON "SharkTankStartup"("acceptedOffer");

-- CreateIndex
CREATE UNIQUE INDEX "SharkTankStartup_season_pitchNumber_key" ON "SharkTankStartup"("season", "pitchNumber");
