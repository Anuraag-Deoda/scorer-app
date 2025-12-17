const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function normalizeName(s) { return (s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

async function consolidateTournament(t) {
  console.log(`\n=== Consolidating: ${t.name} (${t.id}) ===`);
  // Build roster evidence: playerId -> Set(teamId)
  const roster = new Map();
  t.teams.forEach(tt => {
    (tt.players || []).forEach(tp => {
      if (!roster.has(tp.playerId)) roster.set(tp.playerId, new Set());
      roster.get(tp.playerId).add(tt.teamId);
    });
  });

  // Stats grouped by player
  const stats = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
  const byPlayer = new Map();
  for (const s of stats) {
    if (!byPlayer.has(s.playerId)) byPlayer.set(s.playerId, []);
    byPlayer.get(s.playerId).push(s);
  }

  let reassigned = 0, deletedCH = 0, updatedCH = 0, deletedTransfers = 0;

  for (const [playerId, rows] of byPlayer.entries()) {
    // Group player stats by teamId
    const byTeam = new Map(); // teamId -> rows
    rows.forEach(r => {
      if (!byTeam.has(r.teamId)) byTeam.set(r.teamId, []);
      byTeam.get(r.teamId).push(r);
    });

    // If only one team recorded, nothing to consolidate
    if (byTeam.size <= 1) continue;

    // Evidence precedence:
    // 1) If roster shows exactly one team, force all rows to that team
    const rosterTeams = Array.from((roster.get(playerId) || new Set()).values());
    let targetTeamId = null;
    if (rosterTeams.length === 1) {
      targetTeamId = rosterTeams[0];
    } else if (rosterTeams.length > 1) {
      // Player legitimately has multiple teams — keep as-is
      continue;
    } else {
      // 2) No roster evidence: pick majority by matches (then by runs+wickets as tie-breaker)
      const candidates = Array.from(byTeam.entries()).map(([teamId, rs]) => ({
        teamId,
        matches: rs.length,
        score: rs.reduce((a, r) => a + r.runs + r.wickets * 10, 0),
      })).sort((a,b) => (b.matches - a.matches) || (b.score - a.score));
      targetTeamId = candidates[0].teamId;
    }

    // If targetTeamId equals one of existing: reassign others to target
    for (const [teamId, rs] of byTeam.entries()) {
      if (teamId === targetTeamId) continue;
      const ids = rs.map(r => r.id);
      if (ids.length) {
        await prisma.playerStats.updateMany({ where: { id: { in: ids } }, data: { teamId: targetTeamId } });
        reassigned += ids.length;
      }
    }

    // Rebuild career history for this player+tournament to a single row
    const agg = await prisma.playerStats.aggregate({
      where: { tournamentId: t.id, playerId, teamId: targetTeamId },
      _sum: { runs: true, ballsFaced: true, fours: true, sixes: true, wickets: true, ballsBowled: true, runsConceded: true, maidens: true },
      _count: { id: true },
    });
    const allRows = await prisma.playerStats.findMany({ where: { tournamentId: t.id, playerId, teamId: targetTeamId }, orderBy: { matchDate: 'asc' } });
    const joinedDate = allRows[0]?.matchDate || new Date();
    const leftDate = null; // last team only after consolidation

    // Delete all other CH rows for this tournament
    const toDelete = await prisma.playerCareerHistory.findMany({ where: { playerId, tournamentId: t.id, NOT: { teamId: targetTeamId } } });
    if (toDelete.length) {
      await prisma.playerCareerHistory.deleteMany({ where: { id: { in: toDelete.map(x => x.id) } } });
      deletedCH += toDelete.length;
    }

    // Upsert the consolidated CH row
    await prisma.playerCareerHistory.upsert({
      where: { playerId_tournamentId_teamId: { playerId, tournamentId: t.id, teamId: targetTeamId } },
      update: {
        matchesPlayed: agg._count.id || 0,
        runs: agg._sum.runs || 0,
        ballsFaced: agg._sum.ballsFaced || 0,
        fours: agg._sum.fours || 0,
        sixes: agg._sum.sixes || 0,
        wickets: agg._sum.wickets || 0,
        ballsBowled: agg._sum.ballsBowled || 0,
        runsConceded: agg._sum.runsConceded || 0,
        maidens: agg._sum.maidens || 0,
        joinedDate,
        leftDate,
        strikeRate: (agg._sum.ballsFaced || 0) > 0 ? ((agg._sum.runs || 0) / agg._sum.ballsFaced) * 100 : null,
        economyRate: (agg._sum.ballsBowled || 0) > 0 ? ((agg._sum.runsConceded || 0) / agg._sum.ballsBowled) * 6 : null,
        battingAverage: (agg._sum.ballsFaced || 0) > 0 ? ((agg._sum.runs || 0) / agg._sum.ballsFaced) * 100 : null,
        bowlingAverage: (agg._sum.wickets || 0) > 0 ? (agg._sum.runsConceded || 0) / agg._sum.wickets : null,
      },
      create: {
        playerId,
        tournamentId: t.id,
        teamId: targetTeamId,
        matchesPlayed: agg._count.id || 0,
        runs: agg._sum.runs || 0,
        ballsFaced: agg._sum.ballsFaced || 0,
        fours: agg._sum.fours || 0,
        sixes: agg._sum.sixes || 0,
        wickets: agg._sum.wickets || 0,
        ballsBowled: agg._sum.ballsBowled || 0,
        runsConceded: agg._sum.runsConceded || 0,
        maidens: agg._sum.maidens || 0,
        joinedDate,
        leftDate,
      }
    });
    updatedCH++;

    // Remove transfers for this player+tournament (since single team after consolidation)
    const removed = await prisma.playerTransfer.deleteMany({ where: { playerId, tournamentId: t.id } });
    deletedTransfers += removed.count;
  }

  console.log(`Reassigned stats: ${reassigned}, CH deleted: ${deletedCH}, CH updated: ${updatedCH}, transfers removed: ${deletedTransfers}`);
}

async function main() {
  try {
    const tournaments = await prisma.tournament.findMany({
      include: { teams: { include: { team: true, players: true } } },
    });
    for (const t of tournaments) {
      await consolidateTournament(t);
    }
    console.log('\nConsolidation completed.');
  } catch (e) {
    console.error('Consolidation failed:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
