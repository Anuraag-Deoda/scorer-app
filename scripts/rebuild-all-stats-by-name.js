const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function normalizeName(s) {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

async function rebuildTournament(t, playersIndex, teamsIndex) {
  console.log(`\n=== Rebuilding tournament: ${t.name} (${t.id}) ===`);

  // Build team name -> real teamId map from tournament roster
  const teamNameToId = new Map();
  (t.teams || []).forEach(tt => teamNameToId.set(normalizeName(tt.team.name), tt.teamId));

  const finishedMatches = await prisma.tournamentMatch.findMany({
    where: { tournamentId: t.id, status: 'finished' },
  });

  let rebuiltMatches = 0;
  for (const m of finishedMatches) {
    const md = typeof m.matchData === 'string' ? safeJson(m.matchData) : m.matchData;
    if (!md || !Array.isArray(md.teams) || !Array.isArray(md.innings)) continue;

    // Resolve match team index -> real teamId by name
    const matchTeamIdMap = new Map();
    md.teams.forEach((mt, idx) => {
      const tid = teamNameToId.get(normalizeName(mt.name));
      if (tid) matchTeamIdMap.set(idx, tid);
    });

    // Resolve playerId by name only (do not create players)
    const nameToPlayerId = playersIndex; // Map(normalizedName -> id)

    // Aggregate per player across innings
    const agg = new Map(); // playerId -> totals
    const ensure = (pid) => {
      if (!agg.has(pid)) agg.set(pid, { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, wickets: 0, ballsBowled: 0, runsConceded: 0, maidens: 0, teamId: null });
      return agg.get(pid);
    };

    // Build player->teamId preference from md.teams
    const playerToTeamId = new Map();
    md.teams.forEach((mt, idx) => {
      const tid = matchTeamIdMap.get(idx);
      if (!tid) return;
      (mt.players || []).forEach(p => {
        const pid = nameToPlayerId.get(normalizeName(p.name));
        if (pid) playerToTeamId.set(pid, tid);
      });
    });

    md.innings.forEach(inn => {
      const batTid = teamNameToId.get(normalizeName(inn?.battingTeam?.name));
      const bowlTid = teamNameToId.get(normalizeName(inn?.bowlingTeam?.name));
      let overBalls = 0;
      let overRuns = 0;
      (inn.timeline || []).forEach(ball => {
        // Batting
        const batsmanName = findPlayerNameByIdOnCard(inn?.battingTeam, ball?.batsmanId);
        const batsmanId = nameToPlayerId.get(normalizeName(batsmanName));
        if (batsmanId) {
          const s = ensure(batsmanId);
          if (s.teamId == null && batTid) s.teamId = batTid;
          if (ball.event === 'run') {
            s.runs += (ball.runs || 0);
            s.ballsFaced += 1;
            if (ball.runs === 4) s.fours += 1;
            if (ball.runs === 6) s.sixes += 1;
          } else if (['lb','b','w'].includes(ball.event)) {
            s.ballsFaced += 1;
          }
        }
        // Bowling
        const bowlerName = findPlayerNameByIdOnCard(inn?.bowlingTeam, ball?.bowlerId);
        const bowlerId = nameToPlayerId.get(normalizeName(bowlerName));
        if (bowlerId) {
          const s = ensure(bowlerId);
          if (s.teamId == null && bowlTid) s.teamId = bowlTid;
          if (!['wd','nb'].includes(ball.event)) {
            s.ballsBowled += 1;
            overBalls += 1;
          }
          const rc = (ball.runs || 0) + (ball.extras || 0);
          s.runsConceded += rc;
          overRuns += rc;
          if (ball.isWicket) s.wickets += 1;
          if (overBalls === 6) {
            if (overRuns === 0) s.maidens += 1;
            overBalls = 0;
            overRuns = 0;
          }
        }
      });
    });

    // write stats for this match
    await prisma.playerStats.deleteMany({ where: { tournamentId: t.id, tournamentMatchId: m.id } });
    const matchDate = m.completedDate || m.scheduledDate || new Date();
    for (const [pid, s] of agg.entries()) {
      const teamId = s.teamId || playerToTeamId.get(pid);
      if (!teamId) continue;
      const strikeRate = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;
      const economyRate = s.ballsBowled > 0 ? (s.runsConceded / s.ballsBowled) * 6 : 0;
      const battingAverage = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;
      const bowlingAverage = s.wickets > 0 ? s.runsConceded / s.wickets : 0;
      await prisma.playerStats.create({
        data: {
          tournamentId: t.id,
          tournamentMatchId: m.id,
          playerId: pid,
          teamId,
          runs: s.runs,
          ballsFaced: s.ballsFaced,
          fours: s.fours,
          sixes: s.sixes,
          wickets: s.wickets,
          ballsBowled: s.ballsBowled,
          runsConceded: s.runsConceded,
          maidens: s.maidens,
          strikeRate,
          economyRate,
          battingAverage,
          bowlingAverage,
          isSubstitute: false,
          isImpactPlayer: false,
          isManOfMatch: false,
          matchDate,
          venue: md.venue || null,
          matchType: md.matchType || 'T20',
        }
      });
    }
    rebuiltMatches++;
  }

  // Rebuild career history & transfers per player in this tournament
  const stats = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
  const byPlayer = groupBy(stats, s => s.playerId);

  // Reset all transfers for this tournament; recreate below
  await prisma.playerTransfer.deleteMany({ where: { tournamentId: t.id } });

  for (const [playerId, rows] of byPlayer) {
    const byTeam = new Map(); // teamId -> rows
    rows.forEach(r => {
      if (!byTeam.has(r.teamId)) byTeam.set(r.teamId, []);
      byTeam.get(r.teamId).push(r);
    });

    // Build timeline: sort teams by first matchDate
    const timeline = Array.from(byTeam.entries()).map(([teamId, rs]) => {
      const first = rs.reduce((a, r) => (a && a < r.matchDate) ? a : r.matchDate, null) || rs[0].matchDate;
      const last = rs.reduce((a, r) => (a && a > r.matchDate) ? a : r.matchDate, null) || rs[rs.length-1].matchDate;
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
      }), { matches:0, runs:0, ballsFaced:0, fours:0, sixes:0, wickets:0, ballsBowled:0, runsConceded:0, maidens:0 });
      return { teamId, first, last, agg };
    }).sort((a,b) => new Date(a.first) - new Date(b.first));

    // Upsert career history rows; last team leftDate=null
    for (let i = 0; i < timeline.length; i++) {
      const { teamId, first, last, agg } = timeline[i];
      const isLast = i === timeline.length - 1;
      await prisma.playerCareerHistory.upsert({
        where: { playerId_tournamentId_teamId: { playerId, tournamentId: t.id, teamId } },
        update: {
          matchesPlayed: agg.matches,
          runs: agg.runs,
          ballsFaced: agg.ballsFaced,
          fours: agg.fours,
          sixes: agg.sixes,
          wickets: agg.wickets,
          ballsBowled: agg.ballsBowled,
          runsConceded: agg.runsConceded,
          maidens: agg.maidens,
          joinedDate: first,
          leftDate: isLast ? null : last,
          strikeRate: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
          economyRate: agg.ballsBowled > 0 ? (agg.runsConceded / agg.ballsBowled) * 6 : null,
          battingAverage: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
          bowlingAverage: agg.wickets > 0 ? (agg.runsConceded / agg.wickets) : null,
        },
        create: {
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
          joinedDate: first,
          leftDate: isLast ? null : last,
          strikeRate: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
          economyRate: agg.ballsBowled > 0 ? (agg.runsConceded / agg.ballsBowled) * 6 : null,
          battingAverage: agg.ballsFaced > 0 ? (agg.runs / agg.ballsFaced) * 100 : null,
          bowlingAverage: agg.wickets > 0 ? (agg.runsConceded / agg.wickets) : null,
        }
      });
    }

    // Create transfers for actual team switches
    for (let i = 1; i < timeline.length; i++) {
      const prev = timeline[i-1];
      const curr = timeline[i];
      await prisma.playerTransfer.create({
        data: {
          playerId,
          fromTeamId: prev.teamId,
          toTeamId: curr.teamId,
          tournamentId: t.id,
          transferType: 'tournament_change',
          transferDate: curr.first,
          reason: 'Auto-inferred from match participation',
        }
      });
    }
  }

  console.log(`Rebuilt ${rebuiltMatches} matches for ${t.name}`);
}

function safeJson(s) {
  try { return JSON.parse(s); } catch { return null; }
}
function groupBy(arr, keyFn) {
  const m = new Map();
  for (const x of arr) {
    const k = keyFn(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(x);
  }
  return m;
}
function findPlayerNameByIdOnCard(teamCard, id) {
  if (!teamCard || typeof id !== 'number') return undefined;
  const p = (teamCard.players || []).find(p => p && p.id === id);
  return p ? p.name : undefined;
}

async function main() {
  try {
    // Preload players for name mapping
    const players = await prisma.player.findMany({ select: { id: true, name: true } });
    const playersIndex = new Map(players.map(p => [normalizeName(p.name), p.id]));
    const teams = await prisma.team.findMany({ select: { id: true, name: true } });
    const teamsIndex = new Map(teams.map(t => [normalizeName(t.name), t.id]));

    const tournaments = await prisma.tournament.findMany({
      include: {
        teams: { include: { team: true, players: true } },
      },
    });

    for (const t of tournaments) {
      await rebuildTournament(t, playersIndex, teamsIndex);
    }

    console.log('\nAll tournaments rebuilt successfully.');
  } catch (e) {
    console.error('Rebuild failed:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
