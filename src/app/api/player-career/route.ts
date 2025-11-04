import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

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

    // Team associations timeline
    const teamTimeline = player.careerHistory.map(history => ({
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
    }));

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
      transfers: player.transfers,
      performanceTrends,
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