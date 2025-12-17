const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function run() {
  try {
    const player = await prisma.player.findFirst({ where: { name: { equals: 'Anuraag' } } });
    if (!player) {
      console.log('Player Anuraag not found.');
      return;
    }

    const tournaments = await prisma.tournament.findMany({
      include: { teams: { include: { team: true } } },
    });

    let updates = 0;
    for (const t of tournaments) {
      const ac = t.teams.find(tt => (tt.team.name || '').toLowerCase() === 'anuraag challengers');
      if (!ac) continue; // If AC did not participate in this tournament, skip

      // Update all PlayerStats for this player in this tournament to AC team
      const res = await prisma.playerStats.updateMany({
        where: { playerId: player.id, tournamentId: t.id },
        data: { teamId: ac.teamId },
      });
      updates += res.count;

      // Collapse career history to AC only
      // Delete non-AC rows
      await prisma.playerCareerHistory.deleteMany({ where: { playerId: player.id, tournamentId: t.id, NOT: { teamId: ac.teamId } } });

      // Upsert AC row summary from PlayerStats
      const stats = await prisma.playerStats.aggregate({
        where: { playerId: player.id, tournamentId: t.id, teamId: ac.teamId },
        _sum: { runs: true, ballsFaced: true, fours: true, sixes: true, wickets: true, ballsBowled: true, runsConceded: true, maidens: true },
        _count: { id: true },
      });
      const matches = stats._count.id || 0;
      const runs = stats._sum.runs || 0;
      const ballsFaced = stats._sum.ballsFaced || 0;
      const fours = stats._sum.fours || 0;
      const sixes = stats._sum.sixes || 0;
      const wickets = stats._sum.wickets || 0;
      const ballsBowled = stats._sum.ballsBowled || 0;
      const runsConceded = stats._sum.runsConceded || 0;
      const maidens = stats._sum.maidens || 0;

      const whereKey = { playerId_tournamentId_teamId: { playerId: player.id, tournamentId: t.id, teamId: ac.teamId } };
      const existing = await prisma.playerCareerHistory.findUnique({ where: whereKey });
      if (existing) {
        await prisma.playerCareerHistory.update({
          where: { id: existing.id },
          data: {
            matchesPlayed: matches,
            runs,
            ballsFaced,
            fours,
            sixes,
            wickets,
            ballsBowled,
            runsConceded,
            maidens,
            leftDate: null,
            // joinedDate: leave as-is if already set
          },
        });
      } else {
        await prisma.playerCareerHistory.create({
          data: {
            playerId: player.id,
            tournamentId: t.id,
            teamId: ac.teamId,
            matchesPlayed: matches,
            runs,
            ballsFaced,
            fours,
            sixes,
            wickets,
            ballsBowled,
            runsConceded,
            maidens,
          },
        });
      }

      // Remove transfers for this player in this tournament (since always AC)
      await prisma.playerTransfer.deleteMany({ where: { playerId: player.id, tournamentId: t.id } });
    }

    console.log(`Updated Anuraag: PlayerStats rows: ${updates}`);
  } catch (e) {
    console.error('Error fixing Anuraag:', e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
