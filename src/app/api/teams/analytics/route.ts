import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const teamIds = searchParams.get('teamIds')?.split(',').map(id => parseInt(id)).filter(id => !isNaN(id));
    const metric = searchParams.get('metric') || 'winPercentage';
    const timeframe = searchParams.get('timeframe') || 'all'; // 'all', 'recent', 'lastYear'

    if (!teamIds || teamIds.length === 0) {
      return NextResponse.json({ error: 'Team IDs required' }, { status: 400 });
    }

    // Get team histories with tournament data
    const teamHistories = await prisma.teamHistory.findMany({
      where: {
        teamId: { in: teamIds }
      },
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
        }
      }
    });

    // Apply timeframe filtering
    const filteredHistories = teamHistories.map(history => {
      let filteredTournaments = history.tournamentHistories;
      
      if (timeframe === 'recent') {
        filteredTournaments = history.tournamentHistories.slice(0, 5); // Last 5 tournaments
      } else if (timeframe === 'lastYear') {
        const oneYearAgo = new Date();
        oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
        filteredTournaments = history.tournamentHistories.filter(
          th => th.tournament.createdDate >= oneYearAgo
        );
      }

      return {
        ...history,
        tournamentHistories: filteredTournaments
      };
    });

    // Calculate analytics based on metric
    const analytics = filteredHistories.map(history => {
      const tournaments = history.tournamentHistories;
      const totalMatches = tournaments.reduce((sum, t) => sum + t.matchesPlayed, 0);
      const totalWins = tournaments.reduce((sum, t) => sum + t.matchesWon, 0);
      const totalRunsScored = tournaments.reduce((sum, t) => sum + t.runsScored, 0);
      const totalRunsConceded = tournaments.reduce((sum, t) => sum + t.runsConceded, 0);
      const averageNetRunRate = tournaments.length > 0 
        ? tournaments.reduce((sum, t) => sum + t.netRunRate, 0) / tournaments.length 
        : 0;

      let value = 0;
      switch (metric) {
        case 'winPercentage':
          value = totalMatches > 0 ? (totalWins / totalMatches) * 100 : 0;
          break;
        case 'averageScore':
          value = totalMatches > 0 ? totalRunsScored / totalMatches : 0;
          break;
        case 'netRunRate':
          value = averageNetRunRate;
          break;
        case 'consistency':
          // Calculate consistency as standard deviation of tournament performances
          const winPercentages = tournaments.map(t => 
            t.matchesPlayed > 0 ? (t.matchesWon / t.matchesPlayed) * 100 : 0
          );
          const avgWinPercentage = winPercentages.reduce((sum, wp) => sum + wp, 0) / winPercentages.length;
          const variance = winPercentages.reduce((sum, wp) => sum + Math.pow(wp - avgWinPercentage, 2), 0) / winPercentages.length;
          value = 100 - Math.sqrt(variance); // Higher value = more consistent
          break;
        default:
          value = totalMatches;
      }

      return {
        teamId: history.teamId,
        teamName: history.team.name,
        value: Math.round(value * 100) / 100,
        totalMatches,
        totalWins,
        tournaments: tournaments.length,
        trend: calculateTrend(tournaments, metric),
      };
    });

    // Sort by value descending
    analytics.sort((a, b) => b.value - a.value);

    return NextResponse.json({
      metric,
      timeframe,
      data: analytics,
    });
  } catch (error) {
    console.error('Error fetching team analytics:', error);
    return NextResponse.json(
      { error: 'Failed to fetch team analytics' },
      { status: 500 }
    );
  }
}

function calculateTrend(tournaments: any[], metric: string) {
  if (tournaments.length < 2) return 'stable';

  const recent = tournaments.slice(0, Math.min(3, tournaments.length));
  const older = tournaments.slice(Math.min(3, tournaments.length));

  if (recent.length === 0 || older.length === 0) return 'stable';

  let recentValue = 0;
  let olderValue = 0;

  switch (metric) {
    case 'winPercentage':
      recentValue = recent.reduce((sum, t) => sum + (t.matchesPlayed > 0 ? (t.matchesWon / t.matchesPlayed) * 100 : 0), 0) / recent.length;
      olderValue = older.reduce((sum, t) => sum + (t.matchesPlayed > 0 ? (t.matchesWon / t.matchesPlayed) * 100 : 0), 0) / older.length;
      break;
    case 'averageScore':
      recentValue = recent.reduce((sum, t) => sum + (t.matchesPlayed > 0 ? t.runsScored / t.matchesPlayed : 0), 0) / recent.length;
      olderValue = older.reduce((sum, t) => sum + (t.matchesPlayed > 0 ? t.runsScored / t.matchesPlayed : 0), 0) / older.length;
      break;
    case 'netRunRate':
      recentValue = recent.reduce((sum, t) => sum + t.netRunRate, 0) / recent.length;
      olderValue = older.reduce((sum, t) => sum + t.netRunRate, 0) / older.length;
      break;
    default:
      return 'stable';
  }

  const difference = recentValue - olderValue;
  const threshold = metric === 'netRunRate' ? 0.1 : 5; // Different thresholds for different metrics

  if (difference > threshold) return 'improving';
  if (difference < -threshold) return 'declining';
  return 'stable';
}