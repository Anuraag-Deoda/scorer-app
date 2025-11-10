import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId: teamIdStr } = await params;
    const teamId = parseInt(teamIdStr);
    const { searchParams } = new URL(request.url);
    const opponentId = searchParams.get('opponentId');
    
    if (isNaN(teamId)) {
      return NextResponse.json({ error: 'Invalid team ID' }, { status: 400 });
    }

    // Ensure team history exists
    let teamHistory = await prisma.teamHistory.findUnique({
      where: { teamId }
    });

    if (!teamHistory) {
      teamHistory = await prisma.teamHistory.create({
        data: { teamId }
      });
    }

    if (opponentId) {
      // Get specific head-to-head record
      const opponentIdNum = parseInt(opponentId);
      if (isNaN(opponentIdNum)) {
        return NextResponse.json({ error: 'Invalid opponent ID' }, { status: 400 });
      }

      const headToHead = await prisma.teamHeadToHead.findUnique({
        where: {
          teamHistoryId_opponentId: {
            teamHistoryId: teamHistory.id,
            opponentId: opponentIdNum,
          }
        },
        include: {
          opponent: true,
        }
      });

      if (!headToHead) {
        // Calculate and create head-to-head record
        const calculatedRecord = await calculateHeadToHead(teamId, opponentIdNum);
        const newRecord = await prisma.teamHeadToHead.create({
          data: {
            teamHistoryId: teamHistory.id,
            teamId,
            opponentId: opponentIdNum,
            ...calculatedRecord,
          },
          include: {
            opponent: true,
          }
        });
        return NextResponse.json(newRecord);
      }

      return NextResponse.json(headToHead);
    } else {
      // Get all head-to-head records
      const headToHeadRecords = await prisma.teamHeadToHead.findMany({
        where: {
          teamHistoryId: teamHistory.id,
        },
        include: {
          opponent: true,
        },
        orderBy: {
          matchesPlayed: 'desc'
        }
      });

      return NextResponse.json(headToHeadRecords);
    }
  } catch (error) {
    console.error('Error fetching head-to-head records:', error);
    return NextResponse.json(
      { error: 'Failed to fetch head-to-head records' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId: teamIdStr } = await params;
    const teamId = parseInt(teamIdStr);
    const { opponentId } = await request.json();
    
    if (isNaN(teamId) || isNaN(opponentId)) {
      return NextResponse.json({ error: 'Invalid team or opponent ID' }, { status: 400 });
    }

    // Recalculate head-to-head record
    const calculatedRecord = await calculateHeadToHead(teamId, opponentId);
    
    // Ensure team history exists
    let teamHistory = await prisma.teamHistory.findUnique({
      where: { teamId }
    });

    if (!teamHistory) {
      teamHistory = await prisma.teamHistory.create({
        data: { teamId }
      });
    }

    const updatedRecord = await prisma.teamHeadToHead.upsert({
      where: {
        teamHistoryId_opponentId: {
          teamHistoryId: teamHistory.id,
          opponentId,
        }
      },
      update: calculatedRecord,
      create: {
        teamHistoryId: teamHistory.id,
        teamId,
        opponentId,
        ...calculatedRecord,
      },
      include: {
        opponent: true,
      }
    });

    return NextResponse.json(updatedRecord);
  } catch (error) {
    console.error('Error updating head-to-head record:', error);
    return NextResponse.json(
      { error: 'Failed to update head-to-head record' },
      { status: 500 }
    );
  }
}

async function calculateHeadToHead(teamId: number, opponentId: number) {
  // Get all tournament matches between these teams
  const matches = await prisma.tournamentMatch.findMany({
    where: {
      OR: [
        { team1Id: teamId, team2Id: opponentId },
        { team1Id: opponentId, team2Id: teamId },
      ],
      status: 'finished',
    },
    include: {
      tournament: true,
    },
    orderBy: {
      completedDate: 'desc'
    }
  });

  let matchesPlayed = matches.length;
  let matchesWon = 0;
  let matchesLost = 0;
  let matchesTied = 0;
  let totalRunsScored = 0;
  let totalRunsConceded = 0;
  let homeWins = 0;
  let awayWins = 0;
  let neutralWins = 0;
  let recentForm = '';
  let lastMeeting: Date | null = null;
  let lastResult: string | null = null;

  // Process all matches for statistics
  for (const match of matches) {
    if (match.completedDate && (!lastMeeting || match.completedDate > lastMeeting)) {
      lastMeeting = match.completedDate;
    }

    if (match.winnerTeamId === teamId) {
      matchesWon++;
      lastResult = 'won';
      
      // Determine venue type for wins
      if (match.venue?.includes('Home')) {
        homeWins++;
      } else if (match.venue?.includes('Away')) {
        awayWins++;
      } else {
        neutralWins++;
      }
    } else if (match.winnerTeamId === opponentId) {
      matchesLost++;
      lastResult = 'lost';
    } else {
      // This should not happen with current data, but handle gracefully
      // Only count as tie if explicitly no winner AND result mentions tie
      if (match.winnerTeamId === null && match.result?.toLowerCase().includes('tie')) {
        matchesTied++;
        lastResult = 'tied';
      } else {
        // If there's no clear winner but it's not explicitly a tie, count as loss
        matchesLost++;
        lastResult = 'lost';
      }
    }

    // Extract runs from match data if available
    if (match.matchData) {
      const matchData = match.matchData as any;
      if (matchData.innings) {
        for (const innings of matchData.innings) {
          if (innings.battingTeam.id === teamId) {
            totalRunsScored += innings.score;
          } else {
            totalRunsConceded += innings.score;
          }
        }
      }
    }
  }

  // Generate recent form from last 5 matches
  for (const match of matches.slice(0, 5)) {
    if (match.winnerTeamId === teamId) {
      recentForm += 'W';
    } else if (match.winnerTeamId === opponentId) {
      recentForm += 'L';
    } else {
      // Only show T if it's explicitly a tie
      if (match.winnerTeamId === null && match.result?.toLowerCase().includes('tie')) {
        recentForm += 'T';
      } else {
        recentForm += 'L';
      }
    }
  }

  const winPercentage = matchesPlayed > 0 ? (matchesWon / matchesPlayed) * 100 : 0;
  const averageMargin = matchesPlayed > 0 ? (totalRunsScored - totalRunsConceded) / matchesPlayed : 0;

  return {
    matchesPlayed,
    matchesWon,
    matchesLost,
    matchesTied,
    winPercentage,
    averageMargin,
    totalRunsScored,
    totalRunsConceded,
    recentForm: recentForm.slice(0, 5), // Keep only last 5
    lastMeeting,
    lastResult,
    homeWins,
    awayWins,
    neutralWins,
  };
}