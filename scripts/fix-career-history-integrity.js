const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixTournament(t) {
  console.log(`\n=== Fixing career history for tournament: ${t.name} (${t.id}) ===`);

  // Get all player stats for this tournament
  const stats = await prisma.playerStats.findMany({
    where: { tournamentId: t.id },
    orderBy: { matchDate: 'asc' },
  });

  const players = Array.from(new Set(stats.map(s => s.playerId)));
  let fixedHist = 0;
  let removedTransfers = 0;

  for (const playerId of players) {
    const rows = stats.filter(s => s.playerId === playerId);
    if (rows.length === 0) continue;

    // Group by teamId and compute totals + first/last appearance
    const byTeam = new Map();
    for (const r of rows) {
      if (!byTeam.has(r.teamId)) {
        byTeam.set(r.teamId, {
          matches: 0,
          runs: 0,
          ballsFaced: 0,
          fours: 0,
          sixes: 0,
          wickets: 0,
          ballsBowled: 0,
          runsConceded: 0,
          maidens: 0,
          first: r.matchDate || new Date(),
          last: r.matchDate || new Date(),
        });
      }
      const agg = byTeam.get(r.teamId);
      agg.matches += 1;
      agg.runs += r.runs;
      agg.ballsFaced += r.ballsFaced;
      agg.fours += r.fours;
      agg.sixes += r.sixes;
      agg.wickets += r.wickets;
      agg.ballsBowled += r.ballsBowled;
      agg.runsConceded += r.runsConceded;
      agg.maidens += r.maidens;
      const d = r.matchDate || new Date();
      if (d < agg.first) agg.first = d;
      if (d > agg.last) agg.last = d;
    }

    const teamsSorted = Array.from(byTeam.entries()).sort((a, b) => a[1].first - b[1].first);

    // If exactly one team used in this tournament, ensure a single clean history row and remove others
    if (teamsSorted.length === 1) {
      const [teamId, agg] = teamsSorted[0];
      const existing = await prisma.playerCareerHistory.findMany({ where: { playerId, tournamentId: t.id } });

      // Upsert the correct row
      const whereKey = { playerId_tournamentId_teamId: { playerId, tournamentId: t.id, teamId } };
      const existingCorrect = await prisma.playerCareerHistory.findUnique({ where: whereKey });
      if (existingCorrect) {
        await prisma.playerCareerHistory.update({
          where: { id: existingCorrect.id },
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

      // Delete incorrect rows for other teams in this tournament
      const wrongRows = existing.filter(h => h.teamId !== teamId);
      if (wrongRows.length) {
        await prisma.playerCareerHistory.deleteMany({ where: { id: { in: wrongRows.map(w => w.id) } } });
      }

      // Remove transfers for this tournament if only one team used
      const transfers = await prisma.playerTransfer.findMany({ where: { playerId, tournamentId: t.id } });
      if (transfers.length) {
        await prisma.playerTransfer.deleteMany({ where: { id: { in: transfers.map(tr => tr.id) } } });
        removedTransfers += transfers.length;
      }

      fixedHist++;
      continue;
    }

    // If multiple teams used, keep chronological histories and set leftDate for all but the last
    for (let i = 0; i < teamsSorted.length; i++) {
      const [teamId, agg] = teamsSorted[i];
      const isLast = i === teamsSorted.length - 1;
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
            leftDate: isLast ? null : agg.last,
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
            leftDate: isLast ? null : agg.last,
            strikeRate: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            economyRate: agg.ballsBowled > 0 ? (agg.runsConceded / agg.ballsBowled) * 6 : null,
            battingAverage: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
            bowlingAverage: agg.wickets > 0 ? agg.runsConceded / agg.wickets : null,
          },
        });
      }
      fixedHist++;
    }
  }

  console.log(`Tournament fixed: histories updated: ${fixedHist}, transfers removed: ${removedTransfers}`);
}

async function main() {
  try {
    const tournaments = await prisma.tournament.findMany();
    for (const t of tournaments) {
      await fixTournament(t);
    }
    console.log('\nCareer history integrity repair completed.');
  } catch (e) {
    console.error('Error fixing career histories:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
