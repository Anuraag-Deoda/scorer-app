-- CreateTable
CREATE TABLE "Partnership" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "player1Id" INTEGER NOT NULL,
    "player2Id" INTEGER NOT NULL,
    "totalRuns" INTEGER NOT NULL DEFAULT 0,
    "totalBalls" INTEGER NOT NULL DEFAULT 0,
    "partnerships" INTEGER NOT NULL DEFAULT 0,
    "highestPartnership" INTEGER NOT NULL DEFAULT 0,
    "averagePartnership" REAL NOT NULL DEFAULT 0,
    "strikeRate" REAL NOT NULL DEFAULT 0,
    "successRate" REAL NOT NULL DEFAULT 0,
    "powerplayRuns" INTEGER NOT NULL DEFAULT 0,
    "middleOversRuns" INTEGER NOT NULL DEFAULT 0,
    "deathOversRuns" INTEGER NOT NULL DEFAULT 0,
    "firstPartnership" DATETIME,
    "lastPartnership" DATETIME,
    CONSTRAINT "Partnership_player1Id_fkey" FOREIGN KEY ("player1Id") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Partnership_player2Id_fkey" FOREIGN KEY ("player2Id") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PartnershipRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "partnershipId" INTEGER NOT NULL,
    "matchId" INTEGER,
    "tournamentMatchId" TEXT,
    "tournamentId" TEXT,
    "teamId" INTEGER,
    "runs" INTEGER NOT NULL,
    "balls" INTEGER NOT NULL,
    "player1Runs" INTEGER NOT NULL,
    "player2Runs" INTEGER NOT NULL,
    "player1Balls" INTEGER NOT NULL,
    "player2Balls" INTEGER NOT NULL,
    "player1Position" INTEGER NOT NULL,
    "player2Position" INTEGER NOT NULL,
    "phase" TEXT NOT NULL,
    "wicketNumber" INTEGER NOT NULL,
    "matchSituation" TEXT,
    "venue" TEXT,
    "matchDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "howEnded" TEXT,
    "isWinning" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "PartnershipRecord_partnershipId_fkey" FOREIGN KEY ("partnershipId") REFERENCES "Partnership" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PartnershipRecord_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PartnershipRecord_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BattingPositionStats" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "playerId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "matches" INTEGER NOT NULL DEFAULT 0,
    "runs" INTEGER NOT NULL DEFAULT 0,
    "ballsFaced" INTEGER NOT NULL DEFAULT 0,
    "notOuts" INTEGER NOT NULL DEFAULT 0,
    "fours" INTEGER NOT NULL DEFAULT 0,
    "sixes" INTEGER NOT NULL DEFAULT 0,
    "average" REAL NOT NULL DEFAULT 0,
    "strikeRate" REAL NOT NULL DEFAULT 0,
    "highestScore" INTEGER NOT NULL DEFAULT 0,
    "fifties" INTEGER NOT NULL DEFAULT 0,
    "centuries" INTEGER NOT NULL DEFAULT 0,
    "ducks" INTEGER NOT NULL DEFAULT 0,
    "powerplayRuns" INTEGER NOT NULL DEFAULT 0,
    "middleOversRuns" INTEGER NOT NULL DEFAULT 0,
    "deathOversRuns" INTEGER NOT NULL DEFAULT 0,
    "tournamentId" TEXT,
    CONSTRAINT "BattingPositionStats_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BattingPositionStats_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Partnership_player1Id_player2Id_key" ON "Partnership"("player1Id", "player2Id");

-- CreateIndex
CREATE UNIQUE INDEX "BattingPositionStats_playerId_position_tournamentId_key" ON "BattingPositionStats"("playerId", "position", "tournamentId");
