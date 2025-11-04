import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('playerId');
    const tournamentId = searchParams.get('tournamentId');
    const type = searchParams.get('type');

    let whereClause: any = {};
    
    if (playerId) {
      whereClause.playerId = parseInt(playerId);
    }
    
    if (tournamentId) {
      whereClause.tournamentId = tournamentId;
    }
    
    if (type) {
      whereClause.type = type;
    }

    const achievements = await prisma.playerAchievement.findMany({
      where: whereClause,
      include: {
        player: true,
        tournament: true,
      },
      orderBy: { date: 'desc' }
    });

    return NextResponse.json(achievements);

  } catch (error) {
    console.error('Error fetching achievements:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      playerId, 
      tournamentId, 
      type, 
      title, 
      description, 
      value, 
      matchId, 
      venue, 
      opponent, 
      isMilestone, 
      category 
    } = body;

    if (!playerId || !type || !title) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const achievement = await prisma.playerAchievement.create({
      data: {
        playerId: parseInt(playerId),
        tournamentId,
        type,
        title,
        description,
        value: value ? parseInt(value) : null,
        matchId: matchId ? parseInt(matchId) : null,
        venue,
        opponent,
        isMilestone: isMilestone || false,
        category,
      },
      include: {
        player: true,
        tournament: true,
      }
    });

    return NextResponse.json(achievement);

  } catch (error) {
    console.error('Error creating achievement:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Helper function to automatically detect and create achievements
export async function detectAndCreateAchievements(playerStats: any, matchData: any) {
  const achievements = [];

  // Century (100+ runs)
  if (playerStats.runs >= 100) {
    achievements.push({
      playerId: playerStats.playerId,
      tournamentId: matchData.tournamentId,
      type: 'century',
      title: `Century - ${playerStats.runs} runs`,
      description: `Scored ${playerStats.runs} runs in ${playerStats.ballsFaced} balls`,
      value: playerStats.runs,
      matchId: matchData.matchId,
      venue: matchData.venue,
      opponent: matchData.opponent,
      category: 'batting',
      isMilestone: true,
    });
  }
  // Half Century (50-99 runs)
  else if (playerStats.runs >= 50) {
    achievements.push({
      playerId: playerStats.playerId,
      tournamentId: matchData.tournamentId,
      type: 'half-century',
      title: `Half Century - ${playerStats.runs} runs`,
      description: `Scored ${playerStats.runs} runs in ${playerStats.ballsFaced} balls`,
      value: playerStats.runs,
      matchId: matchData.matchId,
      venue: matchData.venue,
      opponent: matchData.opponent,
      category: 'batting',
    });
  }

  // Five wickets haul
  if (playerStats.wickets >= 5) {
    achievements.push({
      playerId: playerStats.playerId,
      tournamentId: matchData.tournamentId,
      type: 'five-wickets',
      title: `Five-wicket haul - ${playerStats.wickets} wickets`,
      description: `Took ${playerStats.wickets} wickets in ${Math.floor(playerStats.ballsBowled / 6)} overs`,
      value: playerStats.wickets,
      matchId: matchData.matchId,
      venue: matchData.venue,
      opponent: matchData.opponent,
      category: 'bowling',
      isMilestone: true,
    });
  }

  // Man of the Match
  if (playerStats.isManOfMatch) {
    achievements.push({
      playerId: playerStats.playerId,
      tournamentId: matchData.tournamentId,
      type: 'man-of-match',
      title: 'Man of the Match',
      description: `Outstanding performance: ${playerStats.runs} runs, ${playerStats.wickets} wickets`,
      matchId: matchData.matchId,
      venue: matchData.venue,
      opponent: matchData.opponent,
      category: 'leadership',
    });
  }

  // Create achievements in database
  for (const achievement of achievements) {
    try {
      await prisma.playerAchievement.create({ data: achievement });
    } catch (error) {
      console.error('Error creating achievement:', error);
    }
  }

  return achievements;
}