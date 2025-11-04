import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export interface MatchResult {
  matchId?: number;
  tournamentMatchId?: string;
  tournamentId?: string;
  teams: Array<{
    id: number;
    name: string;
    players: Array<{
      id: number;
      name: string;
      role?: string;
    }>;
  }>;
  innings: Array<{
    battingTeamId: number;
    bowlingTeamId: number;
    timeline: Array<{
      batsmanId: number;
      bowlerId: number;
      runs: number;
      extras: number;
      event: string;
      isWicket: boolean;
    }>;
  }>;
  venue?: string;
  matchType?: string;
  manOfMatch?: {
    playerId: number;
    name: string;
  };
  result?: {
    winnerTeamId: number;
    margin: string;
  };
}

export class CareerTracker {
  
  /**
   * Update player career history after a match completion
   */
  static async updateCareerFromMatch(matchResult: MatchResult): Promise<void> {
    try {
      // Process each team's players
      for (const team of matchResult.teams) {
        for (const player of team.players) {
          const stats = this.calculatePlayerStats(player.id, matchResult);
          
          // Update player stats record
          await this.createPlayerStatsRecord(player, team, stats, matchResult);
          
          // Update career history if tournament match
          if (matchResult.tournamentId) {
            await this.updatePlayerCareerHistory(player, team, stats, matchResult);
          }
          
          // Detect and create achievements
          await this.detectAchievements(player, stats, matchResult);
        }
      }
      
      // Update team statistics if needed
      await this.updateTeamStatistics(matchResult);
      
    } catch (error) {
      console.error('Error updating career from match:', error);
      throw error;
    }
  }

  /**
   * Calculate individual player statistics from match data
   */
  private static calculatePlayerStats(playerId: number, matchResult: MatchResult) {
    let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
    let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;
    let catches = 0, stumpings = 0, runOuts = 0;

    matchResult.innings.forEach(innings => {
      let overBalls = 0;
      let overRuns = 0;

      innings.timeline.forEach(ball => {
        // Batting statistics
        if (ball.batsmanId === playerId) {
          if (ball.event === 'run') {
            runs += ball.runs;
            ballsFaced += 1;
            if (ball.runs === 4) fours += 1;
            if (ball.runs === 6) sixes += 1;
          } else if (['lb', 'b', 'w'].includes(ball.event)) {
            ballsFaced += 1;
          }
        }

        // Bowling statistics
        if (ball.bowlerId === playerId) {
          if (!['wd', 'nb'].includes(ball.event)) {
            ballsBowled += 1;
            overBalls += 1;
          }
          runsConceded += ball.runs + ball.extras;
          overRuns += ball.runs + ball.extras;
          
          if (ball.isWicket) {
            wickets += 1;
          }
          
          // Check for maiden over
          if (overBalls === 6) {
            if (overRuns === 0) maidens += 1;
            overBalls = 0;
            overRuns = 0;
          }
        }

        // Fielding statistics (simplified - would need more detailed match data)
        // This would require additional fielding data in the match timeline
      });
    });

    // Calculate derived statistics
    const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
    const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;
    const battingAverage = ballsFaced > 0 ? runs / ballsFaced * 100 : 0;
    const bowlingAverage = wickets > 0 ? runsConceded / wickets : 0;

    return {
      runs,
      ballsFaced,
      fours,
      sixes,
      wickets,
      ballsBowled,
      runsConceded,
      maidens,
      catches,
      stumpings,
      runOuts,
      strikeRate,
      economyRate,
      battingAverage,
      bowlingAverage,
      isManOfMatch: matchResult.manOfMatch?.playerId === playerId,
    };
  }

  /**
   * Create player stats record in database
   */
  private static async createPlayerStatsRecord(
    player: any, 
    team: any, 
    stats: any, 
    matchResult: MatchResult
  ) {
    await prisma.playerStats.create({
      data: {
        matchId: matchResult.matchId || null,
        tournamentMatchId: matchResult.tournamentMatchId || null,
        playerId: player.id,
        teamId: team.id,
        tournamentId: matchResult.tournamentId || null,
        runs: stats.runs,
        ballsFaced: stats.ballsFaced,
        fours: stats.fours,
        sixes: stats.sixes,
        wickets: stats.wickets,
        ballsBowled: stats.ballsBowled,
        runsConceded: stats.runsConceded,
        maidens: stats.maidens,
        strikeRate: stats.strikeRate,
        economyRate: stats.economyRate,
        battingAverage: stats.battingAverage,
        bowlingAverage: stats.bowlingAverage,
        isSubstitute: false,
        isImpactPlayer: false,
        isManOfMatch: stats.isManOfMatch,
        matchDate: new Date(),
        venue: matchResult.venue || null,
        matchType: matchResult.matchType || 'T20',
      }
    });
  }

  /**
   * Update player career history for tournament matches
   */
  private static async updatePlayerCareerHistory(
    player: any, 
    team: any, 
    stats: any, 
    matchResult: MatchResult
  ) {
    if (!matchResult.tournamentId) return;

    // Upsert career history record
    const careerHistory = await prisma.playerCareerHistory.upsert({
      where: {
        playerId_tournamentId_teamId: {
          playerId: player.id,
          tournamentId: matchResult.tournamentId,
          teamId: team.id,
        }
      },
      update: {
        matchesPlayed: { increment: 1 },
        runs: { increment: stats.runs },
        ballsFaced: { increment: stats.ballsFaced },
        fours: { increment: stats.fours },
        sixes: { increment: stats.sixes },
        wickets: { increment: stats.wickets },
        ballsBowled: { increment: stats.ballsBowled },
        runsConceded: { increment: stats.runsConceded },
        maidens: { increment: stats.maidens },
        catches: { increment: stats.catches },
        stumpings: { increment: stats.stumpings },
        runOuts: { increment: stats.runOuts },
        manOfMatchAwards: stats.isManOfMatch ? { increment: 1 } : undefined,
        role: player.role || undefined,
      },
      create: {
        playerId: player.id,
        tournamentId: matchResult.tournamentId,
        teamId: team.id,
        matchesPlayed: 1,
        runs: stats.runs,
        ballsFaced: stats.ballsFaced,
        fours: stats.fours,
        sixes: stats.sixes,
        wickets: stats.wickets,
        ballsBowled: stats.ballsBowled,
        runsConceded: stats.runsConceded,
        maidens: stats.maidens,
        catches: stats.catches,
        stumpings: stats.stumpings,
        runOuts: stats.runOuts,
        manOfMatchAwards: stats.isManOfMatch ? 1 : 0,
        role: player.role || null,
      }
    });

    // Recalculate averages
    const updatedHistory = await prisma.playerCareerHistory.findUnique({
      where: { id: careerHistory.id }
    });

    if (updatedHistory) {
      const newBattingAverage = updatedHistory.ballsFaced > 0 ? 
        (updatedHistory.runs / updatedHistory.ballsFaced) * 100 : null;
      const newBowlingAverage = updatedHistory.wickets > 0 ? 
        updatedHistory.runsConceded / updatedHistory.wickets : null;
      const newStrikeRate = updatedHistory.ballsFaced > 0 ? 
        (updatedHistory.runs / updatedHistory.ballsFaced) * 100 : null;
      const newEconomyRate = updatedHistory.ballsBowled > 0 ? 
        (updatedHistory.runsConceded / updatedHistory.ballsBowled) * 6 : null;

      await prisma.playerCareerHistory.update({
        where: { id: careerHistory.id },
        data: {
          battingAverage: newBattingAverage,
          bowlingAverage: newBowlingAverage,
          strikeRate: newStrikeRate,
          economyRate: newEconomyRate,
        }
      });
    }
  }

  /**
   * Detect and create achievements based on performance
   */
  private static async detectAchievements(
    player: any, 
    stats: any, 
    matchResult: MatchResult
  ) {
    const achievements = [];

    // Century (100+ runs)
    if (stats.runs >= 100) {
      achievements.push({
        playerId: player.id,
        tournamentId: matchResult.tournamentId,
        type: 'century',
        title: `Century - ${stats.runs} runs`,
        description: `Scored ${stats.runs} runs in ${stats.ballsFaced} balls`,
        value: stats.runs,
        matchId: matchResult.matchId,
        venue: matchResult.venue,
        opponent: this.getOpponentName(player, matchResult),
        category: 'batting',
        isMilestone: true,
      });
    }
    // Half Century (50-99 runs)
    else if (stats.runs >= 50) {
      achievements.push({
        playerId: player.id,
        tournamentId: matchResult.tournamentId,
        type: 'half-century',
        title: `Half Century - ${stats.runs} runs`,
        description: `Scored ${stats.runs} runs in ${stats.ballsFaced} balls`,
        value: stats.runs,
        matchId: matchResult.matchId,
        venue: matchResult.venue,
        opponent: this.getOpponentName(player, matchResult),
        category: 'batting',
      });
    }

    // Five wickets haul
    if (stats.wickets >= 5) {
      achievements.push({
        playerId: player.id,
        tournamentId: matchResult.tournamentId,
        type: 'five-wickets',
        title: `Five-wicket haul - ${stats.wickets} wickets`,
        description: `Took ${stats.wickets} wickets in ${Math.floor(stats.ballsBowled / 6)} overs`,
        value: stats.wickets,
        matchId: matchResult.matchId,
        venue: matchResult.venue,
        opponent: this.getOpponentName(player, matchResult),
        category: 'bowling',
        isMilestone: true,
      });
    }

    // Hat trick (3 consecutive wickets)
    // This would require more detailed ball-by-ball analysis

    // Man of the Match
    if (stats.isManOfMatch) {
      achievements.push({
        playerId: player.id,
        tournamentId: matchResult.tournamentId,
        type: 'man-of-match',
        title: 'Man of the Match',
        description: `Outstanding performance: ${stats.runs} runs, ${stats.wickets} wickets`,
        matchId: matchResult.matchId,
        venue: matchResult.venue,
        opponent: this.getOpponentName(player, matchResult),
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
  }

  /**
   * Get opponent team name for a player
   */
  private static getOpponentName(player: any, matchResult: MatchResult): string {
    const playerTeam = matchResult.teams.find(team => 
      team.players.some(p => p.id === player.id)
    );
    const opponentTeam = matchResult.teams.find(team => team.id !== playerTeam?.id);
    return opponentTeam?.name || 'Unknown';
  }

  /**
   * Update team statistics (if needed)
   */
  private static async updateTeamStatistics(matchResult: MatchResult) {
    // This could include team-level statistics updates
    // For now, we'll skip this as it's handled elsewhere
  }

  /**
   * Create a transfer record when a player joins a new team
   */
  static async createTransfer(
    playerId: number,
    fromTeamId: number | null,
    toTeamId: number,
    tournamentId: string | null,
    transferType: string,
    auctionPrice?: number,
    reason?: string
  ) {
    try {
      const transfer = await prisma.playerTransfer.create({
        data: {
          playerId,
          fromTeamId,
          toTeamId,
          tournamentId,
          transferType,
          auctionPrice,
          reason,
        }
      });

      // Update career history if tournament is specified
      if (tournamentId) {
        // End previous team association if exists
        if (fromTeamId) {
          await prisma.playerCareerHistory.updateMany({
            where: {
              playerId,
              tournamentId,
              teamId: fromTeamId,
              leftDate: null,
            },
            data: {
              leftDate: new Date(),
            }
          });
        }

        // Create new team association
        await prisma.playerCareerHistory.upsert({
          where: {
            playerId_tournamentId_teamId: {
              playerId,
              tournamentId,
              teamId: toTeamId,
            }
          },
          update: {
            joinedDate: new Date(),
            leftDate: null,
          },
          create: {
            playerId,
            tournamentId,
            teamId: toTeamId,
            joinedDate: new Date(),
          }
        });
      }

      return transfer;
    } catch (error) {
      console.error('Error creating transfer:', error);
      throw error;
    }
  }

  /**
   * Get comprehensive career summary for a player
   */
  static async getCareerSummary(playerId: number) {
    try {
      const [player, careerStats, careerHistory, achievements, transfers] = await Promise.all([
        prisma.player.findUnique({ where: { id: playerId } }),
        prisma.playerStats.aggregate({
          where: { playerId },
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
          _count: { id: true }
        }),
        prisma.playerCareerHistory.findMany({
          where: { playerId },
          include: { tournament: true, team: true },
          orderBy: { joinedDate: 'desc' }
        }),
        prisma.playerAchievement.findMany({
          where: { playerId },
          include: { tournament: true },
          orderBy: { date: 'desc' }
        }),
        prisma.playerTransfer.findMany({
          where: { playerId },
          include: { fromTeam: true, toTeam: true, tournament: true },
          orderBy: { transferDate: 'desc' }
        })
      ]);

      return {
        player,
        careerStats,
        careerHistory,
        achievements,
        transfers,
      };
    } catch (error) {
      console.error('Error getting career summary:', error);
      throw error;
    }
  }
}