import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function safeJson(s: any) {
  try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return null as any; }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('playerId');

    if (!playerId) {
      return NextResponse.json({ error: 'Player ID is required' }, { status: 400 });
    }

    // Get player basic info
    const player = await prisma.player.findUnique({
      where: { id: parseInt(playerId) },
      include: {
        careerHistory: {
          include: {
            tournament: true,
            team: true,
          },
          orderBy: { joinedDate: 'desc' }
        },
        achievements: {
          include: {
            tournament: true,
          },
          orderBy: { date: 'desc' }
        },
        transfers: {
          include: {
            fromTeam: true,
            toTeam: true,
            tournament: true,
          },
          orderBy: { transferDate: 'desc' }
        },
        playerStats: {
          include: {
            team: true,
            tournament: true,
            match: true,
            tournamentMatch: true,
          },
          orderBy: { matchDate: 'desc' },
          take: 50 // Last 50 matches
        }
      }
    });

    if (!player) {
      return NextResponse.json({ error: 'Player not found' }, { status: 404 });
    }

    // Calculate career aggregates
    const careerStats = await prisma.playerStats.aggregate({
      where: { playerId: parseInt(playerId) },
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
      _count: {
        id: true,
      }
    });

    // Handle case where no stats exist yet
    const safeCareerStats = {
      totalMatches: careerStats._count.id || 0,
      totalRuns: careerStats._sum.runs || 0,
      totalWickets: careerStats._sum.wickets || 0,
      ballsFaced: careerStats._sum.ballsFaced || 0,
      ballsBowled: careerStats._sum.ballsBowled || 0,
      fours: careerStats._sum.fours || 0,
      sixes: careerStats._sum.sixes || 0,
      maidens: careerStats._sum.maidens || 0,
      runsConceded: careerStats._sum.runsConceded || 0,
      strikeRate: (careerStats._sum.ballsFaced && careerStats._sum.ballsFaced > 0) ? 
        (careerStats._sum.runs || 0) / careerStats._sum.ballsFaced * 100 : 0,
      battingAverage: (careerStats._count.id && careerStats._count.id > 0) ? 
        (careerStats._sum.runs || 0) / careerStats._count.id : 0,
      bowlingAverage: (careerStats._sum.wickets && careerStats._sum.wickets > 0) ? 
        (careerStats._sum.runsConceded || 0) / careerStats._sum.wickets : 0,
      economyRate: (careerStats._sum.ballsBowled && careerStats._sum.ballsBowled > 0) ? 
        (careerStats._sum.runsConceded || 0) / careerStats._sum.ballsBowled * 6 : 0,
    };

    // Calculate performance trends (last 10 matches)
    const recentMatches = await prisma.playerStats.findMany({
      where: { playerId: parseInt(playerId) },
      orderBy: { matchDate: 'desc' },
      take: 10,
      include: {
        team: true,
        tournament: true,
      }
    });

    // Team associations timeline (dedupe by normalized team name)
    const seenTeams = new Set<string>();
    const teamTimeline = player.careerHistory
      .map(history => ({
        tournamentId: history.tournamentId,
        tournamentName: history.tournament.name,
        teamId: history.teamId,
        teamName: history.team.name,
        joinedDate: history.joinedDate,
        leftDate: history.leftDate,
        role: history.role,
        captaincy: history.captaincy,
        stats: {
          matches: history.matchesPlayed,
          runs: history.runs,
          wickets: history.wickets,
          battingAverage: history.battingAverage,
          bowlingAverage: history.bowlingAverage,
          strikeRate: history.strikeRate,
          economyRate: history.economyRate,
          manOfMatchAwards: history.manOfMatchAwards,
        }
      }))
      .filter(entry => {
        const key = `${entry.tournamentId}:${(entry.teamName || '').trim().toLowerCase()}`;
        if (seenTeams.has(key)) return false;
        seenTeams.add(key);
        return true;
      });

    // Performance trends
    const performanceTrends = recentMatches.map(match => ({
      matchDate: match.matchDate,
      tournament: match.tournament?.name || 'Friendly',
      team: match.team.name,
      runs: match.runs,
      wickets: match.wickets,
      strikeRate: match.strikeRate,
      economyRate: match.economyRate,
      isManOfMatch: match.isManOfMatch,
    }));

    // Derive transfers if DB has none: when team changes across tournaments in time order
    const dbTransfers = (player.transfers || []).map(tr => ({
      id: tr.id,
      transferDate: tr.transferDate,
      transferType: tr.transferType,
      tournament: tr.tournament?.name || null,
      fromTeam: tr.fromTeam?.name || null,
      toTeam: tr.toTeam?.name || null,
    }));

    let inferredTransfers: Array<{ transferDate: Date | null; tournament: string | null; fromTeam: string; toTeam: string; transferType: string } > = [];
    if (dbTransfers.length === 0) {
      const ordered = [...player.careerHistory].sort((a,b) => (a.joinedDate?.getTime()||0) - (b.joinedDate?.getTime()||0));
      for (let i = 1; i < ordered.length; i++) {
        const prev = ordered[i-1];
        const curr = ordered[i];
        if (prev.teamId !== curr.teamId) {
          inferredTransfers.push({
            transferDate: curr.joinedDate || null,
            tournament: curr.tournament?.name || null,
            fromTeam: prev.team?.name || 'Unknown',
            toTeam: curr.team?.name || 'Unknown',
            transferType: 'tournament_change',
          });
        }
      }
    }

    // Against-teams breakdown (by names)
    const opponentStats = {} as Record<string, { matches: number; runs: number; wickets: number }>;
    for (const ps of player.playerStats) {
      const tm = ps.tournamentMatch;
      if (!tm || !tm.matchData) continue;
      const md = typeof tm.matchData === 'string' ? safeJson(tm.matchData as any) : (tm.matchData as any);
      if (!md || !Array.isArray(md.teams)) continue;
      // Determine opponent by team name
      const myTeamName = ps.team?.name || (md.teams.find((t:any)=>Array.isArray(t.players) && t.players.some((p:any)=>p?.name===player.name))?.name);
      const opponent = md.teams.find((t:any)=> (t?.name || '') !== (myTeamName || ''))?.name || 'Unknown';
      const key = (opponent || 'Unknown').trim().toLowerCase();
      if (!opponentStats[key]) opponentStats[key] = { matches: 0, runs: 0, wickets: 0 };
      opponentStats[key].matches += 1;
      opponentStats[key].runs += ps.runs || 0;
      opponentStats[key].wickets += ps.wickets || 0;
    }
    const vsTeams = Object.entries(opponentStats).map(([name, v])=>({ teamName: name, ...v }));

    return NextResponse.json({
      player: {
        id: player.id,
        name: player.name,
        rating: player.rating,
        role: player.role,
        bowlingStyle: player.bowlingStyle,
        battingStyle: player.battingStyle,
        dateOfBirth: player.dateOfBirth,
        nationality: player.nationality,
      },
      careerStats: safeCareerStats,
      teamTimeline,
      achievements: player.achievements,
      transfers: dbTransfers.length ? dbTransfers : inferredTransfers,
      performanceTrends,
      vsTeams,
      recentMatches: player.playerStats.slice(0, 10),
    });

  } catch (error) {
    console.error('Error fetching player career:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { playerId, tournamentId, teamId, role, captaincy } = body;

    if (!playerId || !tournamentId || !teamId) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Create or update career history entry
    const careerHistory = await prisma.playerCareerHistory.upsert({
      where: {
        playerId_tournamentId_teamId: {
          playerId: parseInt(playerId),
          tournamentId,
          teamId: parseInt(teamId),
        }
      },
      update: {
        role,
        captaincy: captaincy || false,
      },
      create: {
        playerId: parseInt(playerId),
        tournamentId,
        teamId: parseInt(teamId),
        role,
        captaincy: captaincy || false,
      },
      include: {
        player: true,
        tournament: true,
        team: true,
      }
    });

    return NextResponse.json(careerHistory);

  } catch (error) {
    console.error('Error creating career history:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}