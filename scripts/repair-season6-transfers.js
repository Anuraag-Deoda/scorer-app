const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function run() {
  try {
    // Get Season 6 tournament (JS filter for SQLite)
    const tournaments = await prisma.tournament.findMany();
    const t = tournaments.find(tt => (tt.name || '').toLowerCase().includes('season 6'));
    if (!t) {
      console.log('No MITR season 6 tournament found.');
      return;
    }

    console.log(`Repairing transfers for: ${t.name} (${t.id})`);

    // For each player with stats in this tournament, infer team timelines and create transfers
    const stats = await prisma.playerStats.findMany({
      where: { tournamentId: t.id },
      orderBy: { matchDate: 'asc' },
    });

    const byPlayer = new Map();
    for (const s of stats) {
      if (!byPlayer.has(s.playerId)) byPlayer.set(s.playerId, []);
      byPlayer.get(s.playerId).push(s);
    }

    let created = 0, updated = 0;

    for (const [playerId, rows] of byPlayer.entries()) {
      // Build per-team first/last dates
      const perTeam = new Map(); // teamId -> { first: Date, last: Date }
      for (const r of rows) {
        const d = r.matchDate || new Date();
        if (!perTeam.has(r.teamId)) perTeam.set(r.teamId, { first: d, last: d });
        const entry = perTeam.get(r.teamId);
        if (d < entry.first) entry.first = d;
        if (d > entry.last) entry.last = d;
      }

      const teamsChrono = Array.from(perTeam.entries()).sort((a, b) => a[1].first - b[1].first);
      if (teamsChrono.length === 0) continue;

      // Update PlayerCareerHistory joined/left dates to reflect first/last appearance
      for (let i = 0; i < teamsChrono.length; i++) {
        const [teamId, tl] = teamsChrono[i];
        const isLast = i === teamsChrono.length - 1;
        const joinedDate = tl.first;
        const leftDate = isLast ? null : tl.last;

        const existing = await prisma.playerCareerHistory.findUnique({
          where: { playerId_tournamentId_teamId: { playerId, tournamentId: t.id, teamId } },
        });

        if (existing) {
          await prisma.playerCareerHistory.update({
            where: { id: existing.id },
            data: { joinedDate, leftDate },
          });
          updated++;
        } else {
          await prisma.playerCareerHistory.create({
            data: { playerId, tournamentId: t.id, teamId, joinedDate, leftDate, matchesPlayed: 0, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, wickets: 0, ballsBowled: 0, runsConceded: 0, maidens: 0 },
          });
          created++;
        }
      }

      // Create transfer records between consecutive teams
      for (let i = 1; i < teamsChrono.length; i++) {
        const [prevTeamId, prevTl] = teamsChrono[i - 1];
        const [currTeamId, currTl] = teamsChrono[i];
        const transferDate = currTl.first;

        // Check if a similar transfer already exists
        const existingTransfer = await prisma.playerTransfer.findFirst({
          where: {
            playerId,
            tournamentId: t.id,
            fromTeamId: prevTeamId,
            toTeamId: currTeamId,
          },
        });
        if (!existingTransfer) {
          await prisma.playerTransfer.create({
            data: {
              playerId,
              fromTeamId: prevTeamId,
              toTeamId: currTeamId,
              tournamentId: t.id,
              transferType: 'tournament_change',
              transferDate,
              reason: 'Auto-inferred from match participation',
            },
          });
          created++;
        }
      }
    }

    console.log(`Transfers repair done. Career history updated: ${updated}, created: ${created}`);
  } catch (e) {
    console.error('Error repairing transfers:', e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
