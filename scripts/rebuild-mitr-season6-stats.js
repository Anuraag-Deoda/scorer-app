const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function run() {
  try {
    // Find the Season 6 tournament
    // SQLite doesn't support mode: 'insensitive' here; fetch and filter in JS
    const candidates = await prisma.tournament.findMany({
      include: {
        teams: { include: { team: true, players: true } },
        matches: true,
      },
    });
    const t = candidates.find(tt => (tt.name || '').toLowerCase().includes('season 6'));

    if (!t) {
      console.log('No MITR season 6 tournament found.');
      return;
    }

    console.log(`Rebuilding stats for: ${t.name} (${t.id})`);

    // Build team name -> id map for robust mapping
    const teamNameToId = new Map();
    t.teams.forEach(tt => teamNameToId.set(tt.team.name.toLowerCase(), tt.teamId));

    const finished = await prisma.tournamentMatch.findMany({
      where: { tournamentId: t.id, status: 'finished' },
    });

    console.log(`Found ${finished.length} finished matches with data`);

    for (const m of finished) {
      const matchData = typeof m.matchData === 'string' ? JSON.parse(m.matchData) : m.matchData;
      if (!matchData || !Array.isArray(matchData.innings) || !Array.isArray(matchData.teams)) {
        console.log(`Skipping match ${m.id} - incomplete matchData`);
        continue;
      }

      // Map match team index -> real teamId
      const matchTeamIdMap = new Map(); // match team idx -> db teamId
      matchData.teams.forEach((mt, idx) => {
        // Prefer team.id if it matches a known team
        if (typeof mt.id === 'number' && t.teams.some(tt => tt.teamId === mt.id)) {
          matchTeamIdMap.set(idx, mt.id);
        } else if (mt.name) {
          const mapped = teamNameToId.get(String(mt.name).toLowerCase());
          if (mapped) matchTeamIdMap.set(idx, mapped);
        }
      });

      // Create player -> teamId map using rosters; fallback by innings batting/bowling team name
      const playerToTeamId = new Map();
      matchData.teams.forEach((mt, idx) => {
        const teamId = matchTeamIdMap.get(idx);
        if (!teamId) return;
        (mt.players || []).forEach(p => {
          if (p && typeof p.id === 'number') playerToTeamId.set(p.id, teamId);
        });
      });

      // Delete existing stats for this match to avoid duplicates
      await prisma.playerStats.deleteMany({ where: { tournamentId: t.id, tournamentMatchId: m.id } });

      // Aggregate per player
      const agg = new Map(); // playerId -> totals
      const ensure = (pid) => {
        if (!agg.has(pid)) agg.set(pid, { runs: 0, ballsFaced: 0, fours: 0, sixes: 0, wickets: 0, ballsBowled: 0, runsConceded: 0, maidens: 0 });
        return agg.get(pid);
      };

      matchData.innings.forEach(inn => {
        const batName = inn?.battingTeam?.name || '';
        const bowlName = inn?.bowlingTeam?.name || '';
        const batTeamId = teamNameToId.get(String(batName).toLowerCase());
        const bowlTeamId = teamNameToId.get(String(bowlName).toLowerCase());

        let overBalls = 0;
        let overRuns = 0;
        (inn.timeline || []).forEach(ball => {
          // Batting
          if (typeof ball.batsmanId === 'number') {
            const s = ensure(ball.batsmanId);
            if (ball.event === 'run') {
              s.runs += ball.runs || 0;
              s.ballsFaced += 1;
              if (ball.runs === 4) s.fours += 1;
              if (ball.runs === 6) s.sixes += 1;
            } else if (['lb', 'b', 'w'].includes(ball.event)) {
              s.ballsFaced += 1;
            }
          }

          // Bowling
          if (typeof ball.bowlerId === 'number') {
            const s = ensure(ball.bowlerId);
            if (!['wd', 'nb'].includes(ball.event)) {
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

      // Write stats
      for (const [playerId, s] of agg.entries()) {
        // Resolve teamId preference by roster map; fallback by checking which team includes player
        let teamId = playerToTeamId.get(playerId);
        if (!teamId) {
          for (const mt of matchData.teams) {
            if ((mt.players || []).some(p => p?.id === playerId)) {
              const mapped = teamNameToId.get(String(mt.name || '').toLowerCase());
              if (mapped) { teamId = mapped; break; }
            }
          }
        }
        if (!teamId) continue; // can't place stat without team

        const strikeRate = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;
        const economyRate = s.ballsBowled > 0 ? (s.runsConceded / s.ballsBowled) * 6 : 0;
        const battingAverage = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;
        const bowlingAverage = s.wickets > 0 ? s.runsConceded / s.wickets : 0;

        await prisma.playerStats.create({
          data: {
            tournamentId: t.id,
            tournamentMatchId: m.id,
            playerId,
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
            matchDate: new Date(),
            venue: matchData.venue || null,
            matchType: matchData.matchType || 'T20',
          }
        });
      }

      console.log(`Rebuilt stats for match ${m.matchNumber} (${m.id})`);
    }

    // Recompute PlayerCareerHistory via aggregate per tournament (reuse prior repair)
    const stats = await prisma.playerStats.findMany({ where: { tournamentId: t.id } });
    const playerIds = Array.from(new Set(stats.map(s => s.playerId)));
    for (const pid of playerIds) {
      // For each team the player represented in this tournament
      const teamIds = Array.from(new Set(stats.filter(s => s.playerId === pid).map(s => s.teamId)));
      for (const teamId of teamIds) {
        const agg = await prisma.playerStats.aggregate({
          where: { tournamentId: t.id, playerId: pid, teamId },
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
          where: { playerId_tournamentId_teamId: { playerId: pid, tournamentId: t.id, teamId } },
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
            playerId: pid,
            tournamentId: t.id,
            teamId,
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
          }
        });
      }
    }

    console.log('Rebuild completed.');
  } catch (e) {
    console.error('Error rebuilding stats:', e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
