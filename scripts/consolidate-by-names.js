const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function normalizeName(s) { return (s || '').trim().toLowerCase().replace(/\s+/g, ' '); }

async function consolidateByNames() {
  try {
    const tournaments = await prisma.tournament.findMany({
      include: {
        teams: { include: { team: true, players: true } },
        matches: true,
      },
    });

    // Preload player maps
    const players = await prisma.player.findMany({ select: { id: true, name: true } });
    const playerIdToName = new Map(players.map(p => [p.id, p.name]));
    const playerNameToId = new Map(players.map(p => [normalizeName(p.name), p.id]));

    for (const t of tournaments) {
      console.log(`\n=== Name-based consolidation: ${t.name} (${t.id}) ===`);
      const teamNameToId = new Map(t.teams.map(tt => [normalizeName(tt.team.name), tt.teamId]));

      // Build counts of team names per player from matchData membership
      const finished = await prisma.tournamentMatch.findMany({ where: { tournamentId: t.id, status: 'finished' } });
      const perPlayerTeamNameCounts = new Map(); // playerId -> Map(teamNameNorm->count)

      for (const m of finished) {
        const md = typeof m.matchData === 'string' ? safeJson(m.matchData) : m.matchData;
        if (!md || !Array.isArray(md.teams)) continue;
        md.teams.forEach(mt => {
          const teamNameNorm = normalizeName(mt.name);
          (mt.players || []).forEach(p => {
            const pid = resolvePlayerIdByName(p?.name, playerNameToId);
            if (!pid) return;
            if (!perPlayerTeamNameCounts.has(pid)) perPlayerTeamNameCounts.set(pid, new Map());
            const map = perPlayerTeamNameCounts.get(pid);
            map.set(teamNameNorm, (map.get(teamNameNorm) || 0) + 1);
          });
        });
      }

      // For each player with stats in this tournament, choose canonical team by:
      // 1) roster (single team), else 2) majority team name from matchData team cards
      const stats = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
      const byPlayer = groupBy(stats, s => s.playerId);

      for (const [playerId, rows] of byPlayer) {
        // Roster evidence
        const rosterTeams = new Set();
        t.teams.forEach(tt => {
          if ((tt.players || []).some(tp => tp.playerId === playerId)) rosterTeams.add(tt.teamId);
        });

        let targetTeamId = null;
        if (rosterTeams.size === 1) {
          targetTeamId = Array.from(rosterTeams)[0];
        } else {
          // Majority by names
          const counts = perPlayerTeamNameCounts.get(playerId) || new Map();
          const sorted = Array.from(counts.entries()).sort((a,b) => b[1]-a[1]);
          if (sorted.length) {
            const nameNorm = sorted[0][0];
            targetTeamId = teamNameToId.get(nameNorm) || null;
          }
          // Fallback: keep current teamId majority
          if (!targetTeamId) {
            const byTeam = groupBy(rows, r => r.teamId);
            const sortedTeams = Array.from(byTeam.entries()).sort((a,b) => b[1].length - a[1].length);
            targetTeamId = sortedTeams[0]?.[0] || null;
          }
        }
        if (!targetTeamId) continue;

        // Reassign all PlayerStats in this tournament to targetTeamId
        const otherRows = rows.filter(r => r.teamId !== targetTeamId);
        if (otherRows.length) {
          await prisma.playerStats.updateMany({ where: { id: { in: otherRows.map(r => r.id) } }, data: { teamId: targetTeamId } });
        }

        // Rebuild PlayerCareerHistory single-row
        const agg = await prisma.playerStats.aggregate({
          where: { tournamentId: t.id, playerId, teamId: targetTeamId },
          _sum: { runs: true, ballsFaced: true, fours: true, sixes: true, wickets: true, ballsBowled: true, runsConceded: true, maidens: true },
          _count: { id: true },
        });
        const rowDates = await prisma.playerStats.findMany({ where: { tournamentId: t.id, playerId, teamId: targetTeamId }, orderBy: { matchDate: 'asc' }, select: { matchDate: true } });
        const joinedDate = rowDates[0]?.matchDate || new Date();

        // Delete other CH rows and transfers, upsert single CH
        await prisma.playerCareerHistory.deleteMany({ where: { playerId, tournamentId: t.id, NOT: { teamId: targetTeamId } } });
        await prisma.playerTransfer.deleteMany({ where: { playerId, tournamentId: t.id } });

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
            leftDate: null,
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
            leftDate: null,
          }
        });
      }

      console.log('Consolidated by names.');
    }
  } catch (e) {
    console.error('consolidateByNames failed:', e);
  } finally {
    await prisma.$disconnect();
  }
}

function safeJson(s) { try { return JSON.parse(s); } catch { return null; } }
function groupBy(arr, keyFn) { const m = new Map(); for (const x of arr) { const k = keyFn(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x);} return m; }
function resolvePlayerIdByName(name, nameToIdMap){
  const norm = normalizeName(name);
  return nameToIdMap.get(norm) || null;
}

consolidateByNames();
