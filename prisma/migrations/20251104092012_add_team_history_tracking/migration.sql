-- CreateTable
CREATE TABLE "TeamHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "teamId" INTEGER NOT NULL,
    "totalTournaments" INTEGER NOT NULL DEFAULT 0,
    "totalMatches" INTEGER NOT NULL DEFAULT 0,
    "matchesWon" INTEGER NOT NULL DEFAULT 0,
    "matchesLost" INTEGER NOT NULL DEFAULT 0,
    "matchesTied" INTEGER NOT NULL DEFAULT 0,
    "winPercentage" REAL NOT NULL DEFAULT 0,
    "averageNetRunRate" REAL NOT NULL DEFAULT 0,
    "totalRunsScored" INTEGER NOT NULL DEFAULT 0,
    "totalRunsConceded" INTEGER NOT NULL DEFAULT 0,
    "totalOversFaced" INTEGER NOT NULL DEFAULT 0,
    "totalOversBowled" INTEGER NOT NULL DEFAULT 0,
    "tournamentsWon" INTEGER NOT NULL DEFAULT 0,
    "finalsReached" INTEGER NOT NULL DEFAULT 0,
    "playoffsReached" INTEGER NOT NULL DEFAULT 0,
    "highestTeamTotal" INTEGER NOT NULL DEFAULT 0,
    "lowestTeamTotal" INTEGER,
    "bestNetRunRate" REAL NOT NULL DEFAULT 0,
    "worstNetRunRate" REAL NOT NULL DEFAULT 0,
    "firstTournament" DATETIME,
    "lastTournament" DATETIME,
    "lastUpdated" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TeamHistory_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamTournamentHistory" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "teamHistoryId" INTEGER NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "teamId" INTEGER NOT NULL,
    "position" INTEGER,
    "points" INTEGER NOT NULL DEFAULT 0,
    "matchesPlayed" INTEGER NOT NULL DEFAULT 0,
    "matchesWon" INTEGER NOT NULL DEFAULT 0,
    "matchesLost" INTEGER NOT NULL DEFAULT 0,
    "matchesTied" INTEGER NOT NULL DEFAULT 0,
    "netRunRate" REAL NOT NULL DEFAULT 0,
    "runsScored" INTEGER NOT NULL DEFAULT 0,
    "runsConceded" INTEGER NOT NULL DEFAULT 0,
    "oversFaced" INTEGER NOT NULL DEFAULT 0,
    "oversBowled" INTEGER NOT NULL DEFAULT 0,
    "squadSize" INTEGER NOT NULL DEFAULT 0,
    "captainId" INTEGER,
    "captainName" TEXT,
    "result" TEXT,
    "eliminatedBy" TEXT,
    "eliminatedIn" TEXT,
    "startDate" DATETIME,
    "endDate" DATETIME,
    CONSTRAINT "TeamTournamentHistory_teamHistoryId_fkey" FOREIGN KEY ("teamHistoryId") REFERENCES "TeamHistory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamTournamentHistory_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamTournamentHistory_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamHeadToHead" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "teamHistoryId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,
    "opponentId" INTEGER NOT NULL,
    "matchesPlayed" INTEGER NOT NULL DEFAULT 0,
    "matchesWon" INTEGER NOT NULL DEFAULT 0,
    "matchesLost" INTEGER NOT NULL DEFAULT 0,
    "matchesTied" INTEGER NOT NULL DEFAULT 0,
    "winPercentage" REAL NOT NULL DEFAULT 0,
    "averageMargin" REAL NOT NULL DEFAULT 0,
    "totalRunsScored" INTEGER NOT NULL DEFAULT 0,
    "totalRunsConceded" INTEGER NOT NULL DEFAULT 0,
    "recentForm" TEXT,
    "lastMeeting" DATETIME,
    "lastResult" TEXT,
    "homeWins" INTEGER NOT NULL DEFAULT 0,
    "awayWins" INTEGER NOT NULL DEFAULT 0,
    "neutralWins" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "TeamHeadToHead_teamHistoryId_fkey" FOREIGN KEY ("teamHistoryId") REFERENCES "TeamHistory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamHeadToHead_opponentId_fkey" FOREIGN KEY ("opponentId") REFERENCES "Team" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamVenueRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "teamHistoryId" INTEGER NOT NULL,
    "teamId" INTEGER NOT NULL,
    "venue" TEXT NOT NULL,
    "matchesPlayed" INTEGER NOT NULL DEFAULT 0,
    "matchesWon" INTEGER NOT NULL DEFAULT 0,
    "matchesLost" INTEGER NOT NULL DEFAULT 0,
    "matchesTied" INTEGER NOT NULL DEFAULT 0,
    "winPercentage" REAL NOT NULL DEFAULT 0,
    "averageScore" INTEGER NOT NULL DEFAULT 0,
    "averageConceded" INTEGER NOT NULL DEFAULT 0,
    "highestScore" INTEGER NOT NULL DEFAULT 0,
    "lowestScore" INTEGER,
    "bestNetRunRate" REAL NOT NULL DEFAULT 0,
    "firstMatch" DATETIME,
    "lastMatch" DATETIME,
    CONSTRAINT "TeamVenueRecord_teamHistoryId_fkey" FOREIGN KEY ("teamHistoryId") REFERENCES "TeamHistory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TeamComposition" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "teamId" INTEGER NOT NULL,
    "tournamentId" TEXT NOT NULL,
    "totalPlayers" INTEGER NOT NULL DEFAULT 0,
    "batsmen" INTEGER NOT NULL DEFAULT 0,
    "bowlers" INTEGER NOT NULL DEFAULT 0,
    "allRounders" INTEGER NOT NULL DEFAULT 0,
    "wicketKeepers" INTEGER NOT NULL DEFAULT 0,
    "newPlayers" INTEGER NOT NULL DEFAULT 0,
    "experiencedPlayers" INTEGER NOT NULL DEFAULT 0,
    "veteranPlayers" INTEGER NOT NULL DEFAULT 0,
    "averageRating" REAL NOT NULL DEFAULT 0,
    "highestRating" INTEGER NOT NULL DEFAULT 0,
    "lowestRating" INTEGER NOT NULL DEFAULT 0,
    "retainedFromPrevious" INTEGER NOT NULL DEFAULT 0,
    "newSignings" INTEGER NOT NULL DEFAULT 0,
    "squadValue" REAL NOT NULL DEFAULT 0,
    "squadBalance" REAL NOT NULL DEFAULT 0,
    CONSTRAINT "TeamComposition_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TeamComposition_tournamentId_fkey" FOREIGN KEY ("tournamentId") REFERENCES "Tournament" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "TeamHistory_teamId_key" ON "TeamHistory"("teamId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamTournamentHistory_teamHistoryId_tournamentId_key" ON "TeamTournamentHistory"("teamHistoryId", "tournamentId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamHeadToHead_teamHistoryId_opponentId_key" ON "TeamHeadToHead"("teamHistoryId", "opponentId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamVenueRecord_teamHistoryId_venue_key" ON "TeamVenueRecord"("teamHistoryId", "venue");

-- CreateIndex
CREATE UNIQUE INDEX "TeamComposition_teamId_tournamentId_key" ON "TeamComposition"("teamId", "tournamentId");
