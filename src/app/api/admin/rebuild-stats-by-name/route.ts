import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function normalizeName(s?: string) {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

type RebuildBody = {
  tournamentName: string;
  matchNumber: number;
  team1Name?: string;
  team2Name?: string;
};

export async function POST(request: NextRequest) {
  try {
    const body: RebuildBody = await request.json();
    const { tournamentName, matchNumber, team1Name, team2Name } = body;

    if (!tournamentName || !matchNumber) {
      return NextResponse.json({ error: 'tournamentName and matchNumber are required' }, { status: 400 });
    }

    // Locate tournament by name (case-insensitive, supports partial)
    const tNorm = normalizeName(tournamentName);
    const allTournaments = await prisma.tournament.findMany();
    const targetTournament =
      allTournaments.find(t => normalizeName(t.name) === tNorm) ||
      allTournaments.find(t => normalizeName(t.name).includes(tNorm)) ||
      allTournaments.find(t => t.name.toLowerCase().includes(tournamentName.toLowerCase()));
    if (!targetTournament) {
      return NextResponse.json({ error: `Tournament not found: ${tournamentName}` }, { status: 404 });
    }

    // Find tournament match by matchNumber (and optionally by team names)
    const matches = await prisma.tournamentMatch.findMany({
      where: { tournamentId: targetTournament.id, matchNumber },
      include: { team1: true, team2: true },
    });
    if (!matches.length) {
      return NextResponse.json({ error: `No match number ${matchNumber} in tournament ${targetTournament.name}` }, { status: 404 });
    }

    const team1Norm = team1Name ? normalizeName(team1Name) : undefined;
    const team2Norm = team2Name ? normalizeName(team2Name) : undefined;

    const match = matches.find(m => {
      if (!team1Norm && !team2Norm) return true;
      const mT1 = normalizeName(m.team1?.name || '');
      const mT2 = normalizeName(m.team2?.name || '');
      const a = team1Norm ? (mT1.includes(team1Norm) || mT2.includes(team1Norm)) : true;
      const b = team2Norm ? (mT1.includes(team2Norm) || mT2.includes(team2Norm)) : true;
      return a && b;
    }) || matches[0];

    if (!match.matchData) {
      return NextResponse.json({ error: 'Match has no stored matchData to rebuild from' }, { status: 400 });
    }

    const matchData: any = match.matchData as any;

    // Name → id maps from DB
    const [dbPlayers, dbTeams] = await Promise.all([
      prisma.player.findMany({ select: { id: true, name: true } }),
      prisma.team.findMany({ select: { id: true, name: true } }),
    ]);
    const playerNameToId = new Map(dbPlayers.map(p => [normalizeName(p.name), p.id]));
    const teamNameToId = new Map(dbTeams.map(t => [normalizeName(t.name), t.id]));

    // Gather existing stats for this match to roll back career history
    const existingStats = await prisma.playerStats.findMany({
      where: { tournamentMatchId: match.id },
    });

    // Roll back career history for existing stats
    for (const ps of existingStats) {
      if (!targetTournament.id || !ps.teamId) continue;
      const hist = await prisma.playerCareerHistory.findFirst({
        where: { playerId: ps.playerId, tournamentId: targetTournament.id, teamId: ps.teamId },
      });
      if (hist) {
        await prisma.playerCareerHistory.update({
          where: { id: hist.id },
          data: {
            matchesPlayed: Math.max(0, hist.matchesPlayed - 1),
            runs: Math.max(0, hist.runs - ps.runs),
            ballsFaced: Math.max(0, hist.ballsFaced - ps.ballsFaced),
            fours: Math.max(0, hist.fours - ps.fours),
            sixes: Math.max(0, hist.sixes - ps.sixes),
            wickets: Math.max(0, hist.wickets - ps.wickets),
            ballsBowled: Math.max(0, hist.ballsBowled - ps.ballsBowled),
            runsConceded: Math.max(0, hist.runsConceded - ps.runsConceded),
            maidens: Math.max(0, hist.maidens - ps.maidens),
          },
        });
      }
    }

    // Delete existing player stats for this match
    await prisma.playerStats.deleteMany({ where: { tournamentMatchId: match.id } });

    // Rebuild stats by name mapping
    const created: any[] = [];

    for (const team of matchData.teams) {
      const tNameNorm = normalizeName(team.name);
      const dbTeamId = teamNameToId.get(tNameNorm) ?? null;

      for (const player of team.players) {
        const dbPlayerId = playerNameToId.get(normalizeName(player.name));
        if (!dbPlayerId || !dbTeamId) continue; // cannot resolve

        // Aggregate stats from stored timeline using match-local ids
        let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
        let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;

        for (const innings of (matchData.innings || [])) {
          // Batting: only when this team batted
          const batName = normalizeName(innings?.battingTeam?.name);
          if (batName === tNameNorm) {
            let overBalls = 0; // for maiden calc when bowling later
            innings.timeline.forEach((ball: any) => {
              if (ball.batsmanId === player.id) {
                if (ball.event === 'run') {
                  runs += ball.runs;
                  ballsFaced += 1;
                  if (ball.runs === 4) fours += 1;
                  if (ball.runs === 6) sixes += 1;
                } else if (["lb", "b", "w"].includes(ball.event)) {
                  ballsFaced += 1;
                }
              }
            });
          }
        }

        for (const innings of (matchData.innings || [])) {
          // Bowling: only when this team bowled
          const bowlName = normalizeName(innings?.bowlingTeam?.name);
          if (bowlName === tNameNorm) {
            let overBalls = 0;
            let overRuns = 0;
            innings.timeline.forEach((ball: any) => {
              if (ball.bowlerId === player.id) {
                if (!['wd', 'nb'].includes(ball.event)) {
                  ballsBowled += 1;
                  overBalls += 1;
                }
                const total = (ball.runs || 0) + (ball.extras || 0);
                runsConceded += total;
                overRuns += total;
                if (ball.isWicket) wickets += 1;
                if (overBalls === 6) {
                  if (overRuns === 0) maidens += 1;
                  overBalls = 0;
                  overRuns = 0;
                }
              }
            });
          }
        }

        const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
        const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;

        const ps = await prisma.playerStats.create({
          data: {
            tournamentMatchId: match.id,
            tournamentId: targetTournament.id,
            playerId: dbPlayerId,
            teamId: dbTeamId,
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
            battingAverage: ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0,
            bowlingAverage: wickets > 0 ? runsConceded / wickets : 0,
            isSubstitute: false,
            isImpactPlayer: false,
            isManOfMatch: normalizeName(matchData?.manOfMatch?.name) === normalizeName(player.name),
            matchDate: new Date(match.completedDate || Date.now()),
            venue: matchData?.venue,
            matchType: matchData?.matchType || targetTournament.matchType || 'T20',
          }
        });
        created.push(ps);

        // Upsert career history increments
        await prisma.playerCareerHistory.upsert({
          where: { playerId_tournamentId_teamId: { playerId: dbPlayerId, tournamentId: targetTournament.id, teamId: dbTeamId } },
          update: {
            matchesPlayed: { increment: 1 },
            runs: { increment: runs },
            ballsFaced: { increment: ballsFaced },
            fours: { increment: fours },
            sixes: { increment: sixes },
            wickets: { increment: wickets },
            ballsBowled: { increment: ballsBowled },
            runsConceded: { increment: runsConceded },
            maidens: { increment: maidens },
          },
          create: {
            playerId: dbPlayerId,
            tournamentId: targetTournament.id,
            teamId: dbTeamId,
            matchesPlayed: 1,
            runs,
            ballsFaced,
            fours,
            sixes,
            wickets,
            ballsBowled,
            runsConceded,
            maidens,
          }
        });
      }
    }

    return NextResponse.json({
      message: 'Rebuilt player stats for tournament match',
      tournament: targetTournament.name,
      matchNumber: matchNumber,
      matchId: match.id,
      createdCount: created.length,
    });
  } catch (error) {
    console.error('Rebuild stats failed:', error);
    return NextResponse.json({ error: (error as Error).message }, { status: 500 });
  }
}