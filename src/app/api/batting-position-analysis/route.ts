import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tournamentId = searchParams.get('tournamentId');
    const playerId = searchParams.get('playerId');

    if (!tournamentId) {
      return NextResponse.json({ error: 'Tournament ID is required' }, { status: 400 });
    }

    // Get tournament matches with match data
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        matches: {
          where: {
            status: 'finished',
            matchData: { not: null }
          }
        }
      }
    });

    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    // Calculate batting position stats from match data
    const positionStats = calculateBattingPositionStats(tournament);
    
    // If playerId is provided, filter for that player
    let playerPositionStats = positionStats;
    if (playerId) {
      playerPositionStats = positionStats.filter(stat => 
        stat.playerId === parseInt(playerId)
      );
    }

    // Get position recommendations for each player
    const positionRecommendations = calculatePositionRecommendations(positionStats);

    // Get overall position analysis
    const positionAnalysis = calculatePositionAnalysis(positionStats);

    return NextResponse.json({
      tournament: {
        id: tournament.id,
        name: tournament.name
      },
      playerPositionStats: playerId ? playerPositionStats : positionStats.slice(0, 50),
      positionRecommendations: playerId ? 
        positionRecommendations.filter(rec => rec.playerId === parseInt(playerId)) :
        positionRecommendations.slice(0, 20),
      positionAnalysis,
      totalPlayers: new Set(positionStats.map(stat => stat.playerId)).size
    });

  } catch (error) {
    console.error('Error fetching batting position analysis:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function calculateBattingPositionStats(tournament: any) {
  const positionStatsMap = new Map();

  tournament.matches.forEach((match: any) => {
    if (!match.matchData?.innings) return;

    match.matchData.innings.forEach((innings: any) => {
      if (!innings.timeline || !innings.battingTeam) return;

      // Track batting order and stats for each player
      const battingOrder = new Map();
      const playerStats = new Map();
      let currentPosition = 1;

      innings.timeline.forEach((ball: any) => {
        // Track batting positions
        if (!battingOrder.has(ball.batsmanId)) {
          battingOrder.set(ball.batsmanId, currentPosition++);
        }

        // Initialize player stats if not exists
        if (!playerStats.has(ball.batsmanId)) {
          playerStats.set(ball.batsmanId, {
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            dots: 0
          });
        }

        const stats = playerStats.get(ball.batsmanId);
        stats.runs += ball.runs || 0;
        stats.balls++;
        if (ball.runs === 4) stats.fours++;
        if (ball.runs === 6) stats.sixes++;
        if (ball.runs === 0) stats.dots++;
      });

      // Process each player's performance at their batting position
      for (const [playerId, position] of battingOrder.entries()) {
        const stats = playerStats.get(playerId);
        if (!stats || stats.balls === 0) continue;

        const player = innings.battingTeam.players.find((p: any) => p.id === playerId);
        if (!player) continue;

        const key = `${playerId}-${position}`;
        
        if (!positionStatsMap.has(key)) {
          positionStatsMap.set(key, {
            playerId,
            playerName: player.name,
            position,
            matches: 0,
            totalRuns: 0,
            totalBalls: 0,
            totalFours: 0,
            totalSixes: 0,
            totalDots: 0,
            highestScore: 0,
            notOuts: 0,
            ducks: 0,
            fifties: 0,
            centuries: 0,
            matchScores: []
          });
        }

        const positionStat = positionStatsMap.get(key);
        positionStat.matches++;
        positionStat.totalRuns += stats.runs;
        positionStat.totalBalls += stats.balls;
        positionStat.totalFours += stats.fours;
        positionStat.totalSixes += stats.sixes;
        positionStat.totalDots += stats.dots;
        positionStat.highestScore = Math.max(positionStat.highestScore, stats.runs);
        positionStat.matchScores.push(stats.runs);

        // Check for milestones
        if (stats.runs === 0) positionStat.ducks++;
        if (stats.runs >= 50 && stats.runs < 100) positionStat.fifties++;
        if (stats.runs >= 100) positionStat.centuries++;
      }
    });
  });

  return Array.from(positionStatsMap.values())
    .map(stat => ({
      ...stat,
      average: stat.matches > 0 ? stat.totalRuns / stat.matches : 0,
      strikeRate: stat.totalBalls > 0 ? (stat.totalRuns / stat.totalBalls) * 100 : 0,
      boundaryPercentage: stat.totalBalls > 0 ? ((stat.totalFours + stat.totalSixes) / stat.totalBalls) * 100 : 0,
      dotBallPercentage: stat.totalBalls > 0 ? (stat.totalDots / stat.totalBalls) * 100 : 0,
      consistency: stat.matches > 1 ? calculateConsistency(stat.matchScores) : 0
    }))
    .sort((a, b) => b.totalRuns - a.totalRuns);
}

function calculatePositionRecommendations(positionStats: any[]) {
  const playerMap = new Map();

  // Group stats by player
  positionStats.forEach(stat => {
    if (!playerMap.has(stat.playerId)) {
      playerMap.set(stat.playerId, {
        playerId: stat.playerId,
        playerName: stat.playerName,
        positions: []
      });
    }
    playerMap.get(stat.playerId).positions.push(stat);
  });

  return Array.from(playerMap.values())
    .map(player => {
      // Sort positions by performance (weighted average of runs, strike rate, and consistency)
      const sortedPositions = player.positions
        .filter(pos => pos.matches >= 2) // Only consider positions played multiple times
        .map(pos => ({
          ...pos,
          performanceScore: (pos.average * 0.4) + (pos.strikeRate * 0.3) + (pos.consistency * 0.3)
        }))
        .sort((a, b) => b.performanceScore - a.performanceScore);

      if (sortedPositions.length === 0) return null;

      const bestPosition = sortedPositions[0];
      const totalMatches = player.positions.reduce((sum, pos) => sum + pos.matches, 0);
      const mostPlayedPosition = player.positions.reduce((max, pos) => 
        pos.matches > max.matches ? pos : max
      );

      return {
        playerId: player.playerId,
        playerName: player.playerName,
        recommendedPosition: bestPosition.position,
        recommendedPositionStats: {
          matches: bestPosition.matches,
          average: bestPosition.average,
          strikeRate: bestPosition.strikeRate,
          highestScore: bestPosition.highestScore
        },
        mostPlayedPosition: mostPlayedPosition.position,
        mostPlayedPositionStats: {
          matches: mostPlayedPosition.matches,
          average: mostPlayedPosition.average,
          strikeRate: mostPlayedPosition.strikeRate
        },
        totalMatches,
        positionsPlayed: player.positions.length,
        allPositions: sortedPositions.map(pos => ({
          position: pos.position,
          matches: pos.matches,
          average: pos.average,
          strikeRate: pos.strikeRate,
          performanceScore: pos.performanceScore
        }))
      };
    })
    .filter(rec => rec !== null)
    .sort((a, b) => b.totalMatches - a.totalMatches);
}

function calculatePositionAnalysis(positionStats: any[]) {
  const positionMap = new Map();

  // Group by position
  for (let pos = 1; pos <= 11; pos++) {
    positionMap.set(pos, {
      position: pos,
      players: [],
      totalMatches: 0,
      totalRuns: 0,
      averageRuns: 0,
      averageStrikeRate: 0,
      topPerformers: []
    });
  }

  positionStats.forEach(stat => {
    if (stat.position >= 1 && stat.position <= 11) {
      const posData = positionMap.get(stat.position);
      posData.players.push(stat);
      posData.totalMatches += stat.matches;
      posData.totalRuns += stat.totalRuns;
    }
  });

  // Calculate averages and top performers for each position
  Array.from(positionMap.values()).forEach(posData => {
    if (posData.players.length > 0) {
      posData.averageRuns = posData.totalRuns / posData.totalMatches;
      posData.averageStrikeRate = posData.players.reduce((sum, p) => sum + p.strikeRate, 0) / posData.players.length;
      posData.topPerformers = posData.players
        .sort((a, b) => b.average - a.average)
        .slice(0, 3)
        .map(p => ({
          playerId: p.playerId,
          playerName: p.playerName,
          matches: p.matches,
          average: p.average,
          strikeRate: p.strikeRate,
          highestScore: p.highestScore
        }));
    }
  });

  return Array.from(positionMap.values());
}

function calculateConsistency(scores: number[]) {
  if (scores.length < 2) return 0;
  
  const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
  const standardDeviation = Math.sqrt(variance);
  
  // Consistency score: lower standard deviation relative to mean = higher consistency
  return mean > 0 ? Math.max(0, 100 - (standardDeviation / mean) * 100) : 0;
}