import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const { teamId: teamIdStr } = await params;
    const teamId = parseInt(teamIdStr);
    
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

    const venueRecords = await prisma.teamVenueRecord.findMany({
      where: {
        teamHistoryId: teamHistory.id,
      },
      orderBy: {
        matchesPlayed: 'desc'
      }
    });

    return NextResponse.json(venueRecords);
  } catch (error) {
    console.error('Error fetching venue records:', error);
    return NextResponse.json(
      { error: 'Failed to fetch venue records' },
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
    
    if (isNaN(teamId)) {
      return NextResponse.json({ error: 'Invalid team ID' }, { status: 400 });
    }

    // Recalculate all venue records for this team
    await recalculateVenueRecords(teamId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating venue records:', error);
    return NextResponse.json(
      { error: 'Failed to update venue records' },
      { status: 500 }
    );
  }
}

async function recalculateVenueRecords(teamId: number) {
  // Ensure team history exists
  let teamHistory = await prisma.teamHistory.findUnique({
    where: { teamId }
  });

  if (!teamHistory) {
    teamHistory = await prisma.teamHistory.create({
      data: { teamId }
    });
  }

  // Get all matches for this team grouped by venue
  const matches = await prisma.tournamentMatch.findMany({
    where: {
      OR: [
        { team1Id: teamId },
        { team2Id: teamId },
      ],
      status: 'finished',
      venue: { not: null },
    },
    include: {
      tournament: true,
    }
  });

  // Group matches by venue
  const venueGroups = matches.reduce((acc, match) => {
    const venue = match.venue || 'Unknown';
    if (!acc[venue]) {
      acc[venue] = [];
    }
    acc[venue].push(match);
    return acc;
  }, {} as Record<string, typeof matches>);

  // Calculate stats for each venue
  for (const [venue, venueMatches] of Object.entries(venueGroups)) {
    let matchesPlayed = venueMatches.length;
    let matchesWon = 0;
    let matchesLost = 0;
    let matchesTied = 0;
    let totalScored = 0;
    let totalConceded = 0;
    let highestScore = 0;
    let lowestScore: number | null = null;
    let firstMatch: Date | null = null;
    let lastMatch: Date | null = null;

    for (const match of venueMatches) {
      if (match.completedDate) {
        if (!firstMatch || match.completedDate < firstMatch) {
          firstMatch = match.completedDate;
        }
        if (!lastMatch || match.completedDate > lastMatch) {
          lastMatch = match.completedDate;
        }
      }

      if (match.winnerTeamId === teamId) {
        matchesWon++;
      } else if (match.winnerTeamId && match.winnerTeamId !== teamId) {
        matchesLost++;
      } else {
        matchesTied++;
      }

      // Extract runs from match data if available
      if (match.matchData) {
        const matchData = match.matchData as any;
        if (matchData.innings) {
          for (const innings of matchData.innings) {
            if (innings.battingTeam.id === teamId) {
              totalScored += innings.score;
              if (innings.score > highestScore) {
                highestScore = innings.score;
              }
              if (lowestScore === null || innings.score < lowestScore) {
                lowestScore = innings.score;
              }
            } else {
              totalConceded += innings.score;
            }
          }
        }
      }
    }

    const winPercentage = matchesPlayed > 0 ? (matchesWon / matchesPlayed) * 100 : 0;
    const averageScore = matchesPlayed > 0 ? Math.round(totalScored / matchesPlayed) : 0;
    const averageConceded = matchesPlayed > 0 ? Math.round(totalConceded / matchesPlayed) : 0;
    const bestNetRunRate = averageScore - averageConceded;

    await prisma.teamVenueRecord.upsert({
      where: {
        teamHistoryId_venue: {
          teamHistoryId: teamHistory.id,
          venue,
        }
      },
      update: {
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageScore,
        averageConceded,
        highestScore,
        lowestScore,
        bestNetRunRate,
        firstMatch,
        lastMatch,
      },
      create: {
        teamHistoryId: teamHistory.id,
        teamId,
        venue,
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageScore,
        averageConceded,
        highestScore,
        lowestScore,
        bestNetRunRate,
        firstMatch,
        lastMatch,
      }
    });
  }
}