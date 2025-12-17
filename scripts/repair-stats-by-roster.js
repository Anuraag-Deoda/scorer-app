const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function repairTournamentByRoster(tid) {
  const t = await prisma.tournament.findUnique({
    where: { id: tid },
    include: {
      teams: { include: { team: true, players: true } },
    },
  });
  if (!t) return { fixed: 0 };

  // Build player -> correct teamId map from roster
  const playerToTeamId = new Map();
  for (const tt of t.teams) {
    for (const tp of tt.players) playerToTeamId.set(tp.playerId, tt.teamId);
  }

  const stats = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
  let updated = 0;
  for (const s of stats) {
    const correctTeamId = playerToTeamId.get(s.playerId);
    if (correctTeamId && s.teamId !== correctTeamId) {
      await prisma.playerStats.update({ where: { id: s.id }, data: { teamId: correctTeamId } });
      updated++;
    }
  }

  // Rebuild PlayerCareerHistory from corrected stats
  const after = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
  const byPlayer = new Map();
  for (const s of after) {
    if (!byPlayer.has(s.playerId)) byPlayer.set(s.playerId, []);
    byPlayer.get(s.playerId).push(s);
  }

  for (const [playerId, rows] of byPlayer.entries()) {
    // Group by teamId
    const perTeam = new Map();
    for (const r of rows) {
      if (!perTeam.has(r.teamId)) perTeam.set(r.teamId, []);
      perTeam.get(r.teamId).push(r);
    }
    const entries = Array.from(perTeam.entries());

    // If only one team used in this tournament, enforce single history row
    if (entries.length === 1) {
      const [teamId, rs] = entries[0];
      const agg = rs.reduce((a, r) => ({
        matches: a.matches + 1,
        runs: a.runs + r.runs,
        ballsFaced: a.ballsFaced + r.ballsFaced,
        fours: a.fours + r.fours,
        sixes: a.sixes + r.sixes,
        wickets: a.wickets + r.wickets,
        ballsBowled: a.ballsBowled + r.ballsBowled,
        runsConceded: a.runsConceded + r.runsConceded,
        maidens: a.maidens + r.maidens,
        first: a.first && a.first < r.matchDate ? a.first : r.matchDate,
        last: a.last && a.last > r.matchDate ? a.last : r.matchDate,
      }), { matches: 0, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, wickets: 0, ballsBowled: 0, runsConceded: 0, maidens: 0, first: null, last: null });

      const whereKey = { playerId_tournamentId_teamId: { playerId, tournamentId: t.id, teamId } };
      const existing = await prisma.playerCareerHistory.findUnique({ where: whereKey });
      if (existing) {
        await prisma.playerCareerHistory.update({
          where: { id: existing.id },
          data: {
            matchesPlayed: agg.matches,
            runs: agg.runs,
            ballsFaced: agg.ballsFaced,
            fours: agg.fours,
            sixes: agg.sixes,
            wickets: agg.wickets,
            ballsBowled: agg.ballsBowled,
            runsConceded: agg.runsConceded,
            maidens: agg.maidens,
            joinedDate: agg.first,
            leftDate: null,
            strikeRate: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            economyRate: agg.ballsBowled > 0 ? (agg.runsConceded / agg.ballsBowled) * 6 : null,
            battingAverage: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            bowlingAverage: agg.wickets > 0 ? agg.runsConceded / agg.wickets : null,
          },
        });
      } else {
        await prisma.playerCareerHistory.create({
          data: {
            playerId,
            tournamentId: t.id,
            teamId,
            matchesPlayed: agg.matches,
            runs: agg.runs,
            ballsFaced: agg.ballsFaced,
            fours: agg.fours,
            sixes: agg.sixes,
            wickets: agg.wickets,
            ballsBowled: agg.ballsBowled,
            runsConceded: agg.runsConceded,
            maidens: agg.maidens,
            joinedDate: agg.first,
            leftDate: null,
            strikeRate: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            economyRate: agg.ballsBowled > 0 ? (agg.runsConceded / agg.ballsBowled) * 6 : null,
            battingAverage: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            bowlingAverage: agg.wickets > 0 ? agg.runsConceded / agg.wickets : null,
          },
        });
      }

      // Delete any other incorrect rows for this player+tournament
      await prisma.playerCareerHistory.deleteMany({ where: { playerId, tournamentId: t.id, NOT: { teamId } } });

      // Remove transfers for this tournament for this player
      await prisma.playerTransfer.deleteMany({ where: { playerId, tournamentId: t.id } });
    }
  }

  return { fixed: updated };
}

async function main() {
  try {
    const tournaments = await prisma.tournament.findMany();
    let totalFixed = 0;
    for (const t of tournaments) {
      const res = await repairTournamentByRoster(t.id);
      totalFixed += res.fixed;
    }
    console.log(`Repaired PlayerStats teamId rows: ${totalFixed}`);
  } catch (e) {
    console.error('Repair failed:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
