const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function repairTournament(t) {
  console.log(`\n=== Repairing tournament: ${t.name} (${t.id}) ===`);

  // Build player -> correct Team.id map from TournamentTeamPlayers
  const tournament = await prisma.tournament.findUnique({
    where: { id: t.id },
    include: {
      teams: {
        include: {
          team: true,
          players: true, // TournamentTeamPlayer[] { playerId }
        },
      },
    },
  });

  const playerToTeamId = new Map();
  const teamIds = new Set();
  tournament.teams.forEach((tt) => {
    teamIds.add(tt.teamId);
    tt.players.forEach((tp) => {
      playerToTeamId.set(tp.playerId, tt.teamId);
    });
  });
  console.log(`Mapped ${playerToTeamId.size} players to their teams`);

  // Fix PlayerStats.teamId mismatches
  const stats = await prisma.playerStats.findMany({
    where: { tournamentId: tournament.id },
    select: { id: true, playerId: true, teamId: true },
  });

  let fixed = 0;
  for (const ps of stats) {
    const correctTeamId = playerToTeamId.get(ps.playerId);
    if (!correctTeamId) continue;
    if (ps.teamId !== correctTeamId) {
      await prisma.playerStats.update({
        where: { id: ps.id },
        data: { teamId: correctTeamId },
      });
      fixed++;
    }
  }
  console.log(`Updated teamId on ${fixed} PlayerStats rows`);

  // Recompute PlayerCareerHistory for each player in this tournament
  const affectedPlayerIds = Array.from(new Set(stats.map((s) => s.playerId)));

  let upserts = 0;
  for (const playerId of affectedPlayerIds) {
    const correctTeamId = playerToTeamId.get(playerId);
    if (!correctTeamId) continue;

    const agg = await prisma.playerStats.aggregate({
      where: { playerId, tournamentId: tournament.id, teamId: correctTeamId },
      _sum: {
        runs: true,
        ballsFaced: true,
        fours: true,
        sixes: true,
        wickets: true,
        ballsBowled: true,
        runsConceded: true,
        maidens: true,
      },
      _count: { id: true },
    });

    const matchesPlayed = agg._count.id || 0;
    const runs = agg._sum.runs || 0;
    const ballsFaced = agg._sum.ballsFaced || 0;
    const fours = agg._sum.fours || 0;
    const sixes = agg._sum.sixes || 0;
    const wickets = agg._sum.wickets || 0;
    const ballsBowled = agg._sum.ballsBowled || 0;
    const runsConceded = agg._sum.runsConceded || 0;
    const maidens = agg._sum.maidens || 0;

    const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : null;
    const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : null;
    const battingAverage = ballsFaced > 0 ? (runs / ballsFaced) * 100 : null;
    const bowlingAverage = wickets > 0 ? runsConceded / wickets : null;

    await prisma.playerCareerHistory.upsert({
      where: {
        playerId_tournamentId_teamId: {
          playerId,
          tournamentId: tournament.id,
          teamId: correctTeamId,
        },
      },
      update: {
        matchesPlayed: { set: matchesPlayed },
        runs: { set: runs },
        ballsFaced: { set: ballsFaced },
        fours: { set: fours },
        sixes: { set: sixes },
        wickets: { set: wickets },
        ballsBowled: { set: ballsBowled },
        runsConceded: { set: runsConceded },
        maidens: { set: maidens },
        strikeRate: { set: strikeRate },
        economyRate: { set: economyRate },
        battingAverage: { set: battingAverage },
        bowlingAverage: { set: bowlingAverage },
      },
      create: {
        playerId,
        tournamentId: tournament.id,
        teamId: correctTeamId,
        matchesPlayed,
        runs,
        ballsFaced,
        fours,
        sixes,
        wickets,
        ballsBowled,
        runsConceded,
        maidens,
        strikeRate,
        economyRate,
        battingAverage,
        bowlingAverage,
      },
    });
    upserts++;
  }
  console.log(`Upserted ${upserts} PlayerCareerHistory rows`);
}

async function main() {
  try {
    let tournaments = await prisma.tournament.findMany({
      where: { name: { contains: 'Phase 6' } },
      select: { id: true, name: true },
    });

    if (tournaments.length === 0) {
      console.log('No Phase 6 tournaments found. Looking for any tournaments with finished matches...');
      tournaments = await prisma.tournament.findMany({
        where: {},
        select: { id: true, name: true },
      });
      // Filter to those that have at least one finished match
      const withFinished = [];
      for (const t of tournaments) {
        const finishedCount = await prisma.tournamentMatch.count({ where: { tournamentId: t.id, status: 'finished' } });
        if (finishedCount > 0) withFinished.push(t);
      }
      tournaments = withFinished;
    }

    if (tournaments.length === 0) {
      console.log('No tournaments with finished matches found. Nothing to repair.');
      return;
    }

    for (const t of tournaments) {
      await repairTournament(t);
    }

    console.log('\nRepair completed successfully.');
  } catch (e) {
    console.error('Error during repair:', e);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main();
