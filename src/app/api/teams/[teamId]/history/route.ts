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

    // Get or create team history
    let teamHistory = await prisma.teamHistory.findUnique({
      where: { teamId },
      include: {
        team: true,
        tournamentHistories: {
          include: {
            tournament: true,
          },
          orderBy: {
            tournament: {
              createdDate: 'desc'
            }
          }
        },
        headToHeadRecords: {
          include: {
            opponent: true,
          },
          orderBy: {
            matchesPlayed: 'desc'
          }
        },
        venueRecords: {
          orderBy: {
            matchesPlayed: 'desc'
          }
        }
      }
    });

    if (!teamHistory) {
      // Create initial team history record
      teamHistory = await prisma.teamHistory.create({
        data: {
          teamId,
        },
        include: {
          team: true,
          tournamentHistories: {
            include: {
              tournament: true,
            }
          },
          headToHeadRecords: {
            include: {
              opponent: true,
            }
          },
          venueRecords: true
        }
      });
    }

    return NextResponse.json(teamHistory);
  } catch (error) {
    console.error('Error fetching team history:', error);
    return NextResponse.json(
      { error: 'Failed to fetch team history' },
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

    // Recalculate team history from all tournaments
    await recalculateTeamHistory(teamId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating team history:', error);
    return NextResponse.json(
      { error: 'Failed to update team history' },
      { status: 500 }
    );
  }
}

async function recalculateTeamHistory(teamId: number) {
  // Get all tournament participations
  const tournamentTeams = await prisma.tournamentTeam.findMany({
    where: { teamId },
    include: {
      tournament: true,
    }
  });

  // Calculate overall statistics
  let totalMatches = 0;
  let matchesWon = 0;
  let matchesLost = 0;
  let matchesTied = 0;
  let totalRunsScored = 0;
  let totalRunsConceded = 0;
  let totalOversFaced = 0;
  let totalOversBowled = 0;
  let tournamentsWon = 0;
  let finalsReached = 0;
  let playoffsReached = 0;
  let highestTeamTotal = 0;
  let lowestTeamTotal: number | null = null;
  let bestNetRunRate = -999;
  let worstNetRunRate = 999;
  let firstTournament: Date | null = null;
  let lastTournament: Date | null = null;

  for (const tournamentTeam of tournamentTeams) {
    totalMatches += tournamentTeam.matchesPlayed;
    matchesWon += tournamentTeam.matchesWon;
    matchesLost += tournamentTeam.matchesLost;
    matchesTied += tournamentTeam.matchesTied;
    totalRunsScored += tournamentTeam.runsScored;
    totalRunsConceded += tournamentTeam.runsConceded;
    totalOversFaced += tournamentTeam.oversFaced;
    totalOversBowled += tournamentTeam.oversBowled;

    if (tournamentTeam.netRunRate > bestNetRunRate) {
      bestNetRunRate = tournamentTeam.netRunRate;
    }
    if (tournamentTeam.netRunRate < worstNetRunRate) {
      worstNetRunRate = tournamentTeam.netRunRate;
    }

    const tournamentDate = tournamentTeam.tournament.createdDate;
    if (!firstTournament || tournamentDate < firstTournament) {
      firstTournament = tournamentDate;
    }
    if (!lastTournament || tournamentDate > lastTournament) {
      lastTournament = tournamentDate;
    }

    // Check tournament outcomes
    if (tournamentTeam.points > 0) {
      playoffsReached++;
    }

    // Check if this team won the tournament by looking at final match
    const finalMatch = await prisma.tournamentMatch.findFirst({
      where: {
        tournamentId: tournamentTeam.tournamentId,
        round: 'final',
        winnerTeamId: teamId,
      }
    });

    if (finalMatch) {
      tournamentsWon++;
    }

    // Check if this team reached the final
    const reachedFinal = await prisma.tournamentMatch.findFirst({
      where: {
        tournamentId: tournamentTeam.tournamentId,
        round: 'final',
        OR: [
          { team1Id: teamId },
          { team2Id: teamId }
        ]
      }
    });

    if (reachedFinal) {
      finalsReached++;
    }
  }

  // Calculate highest and lowest team totals from match data
  const allMatches = await prisma.tournamentMatch.findMany({
    where: {
      OR: [
        { team1Id: teamId },
        { team2Id: teamId }
      ],
      status: 'finished',
      matchData: { not: null }
    }
  });

  for (const match of allMatches) {
    if (match.matchData) {
      const matchData = match.matchData as any;
      if (matchData.innings) {
        for (const innings of matchData.innings) {
          if (innings.battingTeam && innings.battingTeam.id === teamId) {
            const score = innings.score || 0;
            if (score > highestTeamTotal) {
              highestTeamTotal = score;
            }
            if (lowestTeamTotal === null || score < lowestTeamTotal) {
              lowestTeamTotal = score;
            }
          }
        }
      }
    }
  }

  const winPercentage = totalMatches > 0 ? (matchesWon / totalMatches) * 100 : 0;
  const averageNetRunRate = tournamentTeams.length > 0 
    ? tournamentTeams.reduce((sum, tt) => sum + tt.netRunRate, 0) / tournamentTeams.length 
    : 0;

  // Update or create team history
  await prisma.teamHistory.upsert({
    where: { teamId },
    update: {
      totalTournaments: tournamentTeams.length,
      totalMatches,
      matchesWon,
      matchesLost,
      matchesTied,
      winPercentage,
      averageNetRunRate,
      totalRunsScored,
      totalRunsConceded,
      totalOversFaced,
      totalOversBowled,
      tournamentsWon,
      finalsReached,
      playoffsReached,
      highestTeamTotal,
      lowestTeamTotal,
      bestNetRunRate,
      worstNetRunRate,
      firstTournament,
      lastTournament,
    },
    create: {
      teamId,
      totalTournaments: tournamentTeams.length,
      totalMatches,
      matchesWon,
      matchesLost,
      matchesTied,
      winPercentage,
      averageNetRunRate,
      totalRunsScored,
      totalRunsConceded,
      totalOversFaced,
      totalOversBowled,
      tournamentsWon,
      finalsReached,
      playoffsReached,
      highestTeamTotal,
      lowestTeamTotal,
      bestNetRunRate,
      worstNetRunRate,
      firstTournament,
      lastTournament,
    }
  });

  // Update tournament histories
  for (const tournamentTeam of tournamentTeams) {
    // Determine tournament result
    let result = 'group-stage';
    
    // Check if won the tournament
    const finalWin = await prisma.tournamentMatch.findFirst({
      where: {
        tournamentId: tournamentTeam.tournamentId,
        round: 'final',
        winnerTeamId: teamId,
      }
    });

    if (finalWin) {
      result = 'winner';
    } else {
      // Check if reached final but lost
      const finalLoss = await prisma.tournamentMatch.findFirst({
        where: {
          tournamentId: tournamentTeam.tournamentId,
          round: 'final',
          OR: [
            { team1Id: teamId },
            { team2Id: teamId }
          ],
          winnerTeamId: { not: teamId }
        }
      });

      if (finalLoss) {
        result = 'runner-up';
      } else {
        // Check if reached playoffs/semifinals
        const playoffMatch = await prisma.tournamentMatch.findFirst({
          where: {
            tournamentId: tournamentTeam.tournamentId,
            OR: [
              { round: 'qualifier-1' },
              { round: 'qualifier-2' },
              { round: 'eliminator' },
              { round: 'semi-final' }
            ],
            OR: [
              { team1Id: teamId },
              { team2Id: teamId }
            ]
          }
        });

        if (playoffMatch) {
          result = 'playoffs';
        }
      }
    }

    await prisma.teamTournamentHistory.upsert({
      where: {
        teamHistoryId_tournamentId: {
          teamHistoryId: (await prisma.teamHistory.findUnique({ where: { teamId } }))!.id,
          tournamentId: tournamentTeam.tournamentId,
        }
      },
      update: {
        points: tournamentTeam.points,
        matchesPlayed: tournamentTeam.matchesPlayed,
        matchesWon: tournamentTeam.matchesWon,
        matchesLost: tournamentTeam.matchesLost,
        matchesTied: tournamentTeam.matchesTied,
        netRunRate: tournamentTeam.netRunRate,
        runsScored: tournamentTeam.runsScored,
        runsConceded: tournamentTeam.runsConceded,
        oversFaced: tournamentTeam.oversFaced,
        oversBowled: tournamentTeam.oversBowled,
        startDate: tournamentTeam.tournament.startDate,
        endDate: tournamentTeam.tournament.endDate,
        result,
      },
      create: {
        teamHistoryId: (await prisma.teamHistory.findUnique({ where: { teamId } }))!.id,
        tournamentId: tournamentTeam.tournamentId,
        teamId,
        points: tournamentTeam.points,
        matchesPlayed: tournamentTeam.matchesPlayed,
        matchesWon: tournamentTeam.matchesWon,
        matchesLost: tournamentTeam.matchesLost,
        matchesTied: tournamentTeam.matchesTied,
        netRunRate: tournamentTeam.netRunRate,
        runsScored: tournamentTeam.runsScored,
        runsConceded: tournamentTeam.runsConceded,
        oversFaced: tournamentTeam.oversFaced,
        oversBowled: tournamentTeam.oversBowled,
        startDate: tournamentTeam.tournament.startDate,
        endDate: tournamentTeam.tournament.endDate,
        result,
      }
    });
  }
}