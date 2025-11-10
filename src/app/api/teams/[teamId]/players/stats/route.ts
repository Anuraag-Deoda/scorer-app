import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(
  request: NextRequest,
  { params }: { params: { teamId: string } }
) {
  try {
    const teamId = parseInt(params.teamId);

    if (isNaN(teamId)) {
      return NextResponse.json(
        { error: 'Invalid team ID' },
        { status: 400 }
      );
    }

    // Get all player statistics for players who have ever been part of this team
    const playerStats = await prisma.playerStats.findMany({
      where: {
        OR: [
          { teamId: teamId },
          {
            player: {
              teamPlayers: {
                some: {
                  teamId: teamId
                }
              }
            }
          }
        ]
      },
      include: {
        player: {
          select: {
            id: true,
            name: true,
          }
        },
        team: {
          select: {
            id: true,
            name: true,
          }
        }
      },
      orderBy: [
        { runs: 'desc' },
        { wickets: 'desc' }
      ]
    });

    // Group by player and aggregate stats
    const playerStatsMap = new Map();

    playerStats.forEach(stat => {
      const playerId = stat.playerId;
      const playerName = stat.player.name;
      
      if (!playerStatsMap.has(playerId)) {
        playerStatsMap.set(playerId, {
          playerId,
          playerName,
          teamName: stat.team.name,
          matches: 0,
          runs: 0,
          ballsFaced: 0,
          fours: 0,
          sixes: 0,
          wickets: 0,
          ballsBowled: 0,
          runsConceded: 0,
          maidens: 0,
          bestBattingScore: 0,
          bestBowlingFigures: null,
          matchOfTheBestPerformance: null,
        });
      }

      const aggregated = playerStatsMap.get(playerId);
      aggregated.matches += stat.matches;
      aggregated.runs += stat.runs;
      aggregated.ballsFaced += stat.ballsFaced;
      aggregated.fours += stat.fours;
      aggregated.sixes += stat.sixes;
      aggregated.wickets += stat.wickets;
      aggregated.ballsBowled += stat.ballsBowled;
      aggregated.runsConceded += stat.runsConceded;
      aggregated.maidens += stat.maidens;

      // Track best performances (this is simplified - in a real app you'd track individual match performances)
      if (stat.runs > aggregated.bestBattingScore) {
        aggregated.bestBattingScore = stat.runs;
      }
    });

    // Convert to array and calculate derived stats
    const result = Array.from(playerStatsMap.values()).map(player => ({
      ...player,
      average: player.wickets > 0 ? player.runsConceded / player.wickets : 0,
      strikeRate: player.ballsFaced > 0 ? (player.runs / player.ballsFaced) * 100 : 0,
      economyRate: player.ballsBowled > 0 ? (player.runsConceded / player.ballsBowled) * 6 : 0,
      bestBowlingFigures: player.wickets > 0 ? `${Math.floor(player.wickets / player.matches)}/${Math.floor(player.runsConceded / player.matches)}` : null,
    }));

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching team player stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch team player statistics' },
      { status: 500 }
    );
  }
}