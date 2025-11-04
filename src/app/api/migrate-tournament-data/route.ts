import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'analyze';
    
    if (action === 'analyze') {
      return await analyzeTournamentData();
    } else if (action === 'migrate') {
      return await migrateTournamentData();
    } else {
      return NextResponse.json({ error: 'Invalid action. Use ?action=analyze or ?action=migrate' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error in migration API:', error);
    return NextResponse.json({ error: 'Internal server error', details: error.message }, { status: 500 });
  }
}

async function analyzeTournamentData() {
  try {
    // Check tournaments
    const tournaments = await prisma.tournament.findMany({
      select: {
        id: true,
        name: true,
        status: true,
        _count: {
          select: {
            teams: true,
            matches: true,
          }
        }
      }
    });
    
    // Check existing data
    const playerStats = await prisma.playerStats.count();
    const careerHistory = await prisma.playerCareerHistory.count();
    const totalPlayers = await prisma.player.count();
    
    // Get tournament details
    const tournamentDetails = [];
    for (const tournament of tournaments) {
      const matches = await prisma.tournamentMatch.findMany({
        where: { tournamentId: tournament.id },
        select: {
          id: true,
          status: true,
          matchData: true,
        }
      });
      
      const matchesWithData = matches.filter(m => m.matchData !== null).length;
      
      const teams = await prisma.tournamentTeam.findMany({
        where: { tournamentId: tournament.id },
        include: {
          team: { select: { name: true } },
          _count: { select: { players: true } }
        }
      });
      
      tournamentDetails.push({
        id: tournament.id,
        name: tournament.name,
        status: tournament.status,
        totalMatches: matches.length,
        matchesWithData,
        teams: teams.map(t => ({
          name: t.team.name,
          playerCount: t._count.players
        }))
      });
    }
    
    return NextResponse.json({
      summary: {
        totalTournaments: tournaments.length,
        totalPlayers,
        existingPlayerStats: playerStats,
        existingCareerHistory: careerHistory,
      },
      tournaments: tournamentDetails,
      canMigrate: tournaments.length > 0 && playerStats === 0,
      message: tournaments.length === 0 
        ? 'No tournaments found in database'
        : playerStats > 0 
          ? 'Player stats already exist - migration may duplicate data'
          : `Found ${tournaments.length} tournaments ready for migration`
    });
    
  } catch (error) {
    console.error('Error analyzing tournament data:', error);
    return NextResponse.json({ error: 'Failed to analyze tournament data', details: error.message }, { status: 500 });
  }
}

async function migrateTournamentData() {
  try {
    // First analyze what we have
    const analysis = await analyzeTournamentData();
    const analysisData = await analysis.json();
    
    if (analysisData.summary.totalTournaments === 0) {
      return NextResponse.json({ 
        error: 'No tournaments found to migrate',
        analysis: analysisData
      });
    }
    
    let totalStatsCreated = 0;
    let totalHistoryCreated = 0;
    const processedTournaments = [];
    
    // Get all tournaments
    const tournaments = await prisma.tournament.findMany();
    
    for (const tournament of tournaments) {
      console.log(`Processing tournament: ${tournament.name}`);
      
      // Get tournament teams and players
      const tournamentTeams = await prisma.tournamentTeam.findMany({
        where: { tournamentId: tournament.id },
        include: {
          team: true,
          players: {
            include: {
              player: true
            }
          }
        }
      });
      
      // Create career history for all players in tournament
      for (const tournamentTeam of tournamentTeams) {
        for (const tournamentPlayer of tournamentTeam.players) {
          const existingHistory = await prisma.playerCareerHistory.findUnique({
            where: {
              playerId_tournamentId_teamId: {
                playerId: tournamentPlayer.playerId,
                tournamentId: tournament.id,
                teamId: tournamentTeam.teamId,
              }
            }
          });
          
          if (!existingHistory) {
            await prisma.playerCareerHistory.create({
              data: {
                playerId: tournamentPlayer.playerId,
                tournamentId: tournament.id,
                teamId: tournamentTeam.teamId,
                matchesPlayed: 0,
                runs: 0,
                ballsFaced: 0,
                fours: 0,
                sixes: 0,
                wickets: 0,
                ballsBowled: 0,
                runsConceded: 0,
                maidens: 0,
                catches: 0,
                stumpings: 0,
                runOuts: 0,
                manOfMatchAwards: 0,
              }
            });
            totalHistoryCreated++;
          }
        }
      }
      
      // Get matches with data
      const matches = await prisma.tournamentMatch.findMany({
        where: { 
          tournamentId: tournament.id,
          matchData: { not: null }
        }
      });
      
      console.log(`Found ${matches.length} matches with data for ${tournament.name}`);
      
      // Process each match
      for (const match of matches) {
        try {
          const matchData = match.matchData as any;
          
          if (matchData && matchData.teams && Array.isArray(matchData.teams)) {
            for (const team of matchData.teams) {
              if (team.players && Array.isArray(team.players)) {
                for (const player of team.players) {
                  // Calculate stats from timeline data
                  let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
                  let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;
                  
                  // Process all innings for this match
                  if (matchData.innings && Array.isArray(matchData.innings)) {
                    for (const innings of matchData.innings) {
                      if (innings.timeline && Array.isArray(innings.timeline)) {
                        let overBalls = 0;
                        let overRuns = 0;
                        
                        for (const ball of innings.timeline) {
                          // Batting stats
                          if (ball.batsmanId === player.id) {
                            if (ball.event === 'run') {
                              runs += ball.runs || 0;
                              ballsFaced += 1;
                              if (ball.runs === 4) fours += 1;
                              if (ball.runs === 6) sixes += 1;
                            } else if (['lb', 'b', 'w'].includes(ball.event)) {
                              if (ball.event !== 'lb' && ball.event !== 'b') {
                                ballsFaced += 1;
                              }
                              runs += ball.runs || 0;
                              if (ball.runs === 4) fours += 1;
                              if (ball.runs === 6) sixes += 1;
                            }
                          }
                          
                          // Bowling stats
                          if (ball.bowlerId === player.id) {
                            if (!['wd', 'nb'].includes(ball.event)) {
                              ballsBowled += 1;
                              overBalls += 1;
                            }
                            runsConceded += (ball.runs || 0) + (ball.extras || 0);
                            overRuns += (ball.runs || 0) + (ball.extras || 0);
                            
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
                        }
                      }
                    }
                  }
                  
                  // Only create stats if player actually participated
                  if (runs > 0 || wickets > 0 || ballsFaced > 0 || ballsBowled > 0) {
                    const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
                    const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;
                    
                    // Find the actual team ID in database by name
                    const dbTeam = await prisma.team.findFirst({
                      where: { name: team.name }
                    });
                    
                    if (!dbTeam) {
                      console.log(`Team not found: ${team.name}`);
                      continue;
                    }
                    
                    // Find the actual player ID in database by name
                    const dbPlayer = await prisma.player.findFirst({
                      where: { name: player.name }
                    });
                    
                    if (!dbPlayer) {
                      console.log(`Player not found: ${player.name}`);
                      continue;
                    }
                    
                    await prisma.playerStats.create({
                      data: {
                        tournamentMatchId: match.id,
                        playerId: dbPlayer.id,
                        teamId: dbTeam.id,
                        tournamentId: tournament.id,
                        runs,
                        ballsFaced,
                        fours,
                        sixes,
                        wickets,
                        ballsBowled,
                        runsConceded,
                        maidens,
                        strikeRate,
                        economyRate,
                        battingAverage: strikeRate,
                        bowlingAverage: wickets > 0 ? runsConceded / wickets : 0,
                        isSubstitute: false,
                        isImpactPlayer: false,
                        isManOfMatch: false,
                        matchDate: match.completedDate || match.scheduledDate || new Date(),
                        venue: match.venue || 'Unknown',
                        matchType: tournament.matchType || 'T20',
                      }
                    });
                    totalStatsCreated++;
                    
                    // Update career history
                    await prisma.playerCareerHistory.updateMany({
                      where: {
                        playerId: dbPlayer.id,
                        tournamentId: tournament.id,
                        teamId: dbTeam.id,
                      },
                      data: {
                        matchesPlayed: { increment: 1 },
                        runs: { increment: runs },
                        ballsFaced: { increment: ballsFaced },
                        fours: { increment: fours },
                        sixes: { increment: sixes },
                        wickets: { increment: wickets },
                        ballsBowled: { increment: ballsBowled },
                        runsConceded: { increment: runsConceded },
                        maidens: { increment: maidens },
                      }
                    });
                  }
                }
              }
            }
          }
        } catch (matchError) {
          console.error(`Error processing match ${match.id}:`, matchError);
        }
      }
      
      processedTournaments.push({
        id: tournament.id,
        name: tournament.name,
        matchesProcessed: matches.length,
      });
    }
    
    // Update career averages
    const careerHistories = await prisma.playerCareerHistory.findMany();
    for (const history of careerHistories) {
      const battingAverage = history.ballsFaced > 0 ? (history.runs / history.ballsFaced) * 100 : null;
      const bowlingAverage = history.wickets > 0 ? history.runsConceded / history.wickets : null;
      const strikeRate = history.ballsFaced > 0 ? (history.runs / history.ballsFaced) * 100 : null;
      const economyRate = history.ballsBowled > 0 ? (history.runsConceded / history.ballsBowled) * 6 : null;

      await prisma.playerCareerHistory.update({
        where: { id: history.id },
        data: {
          battingAverage,
          bowlingAverage,
          strikeRate,
          economyRate,
        }
      });
    }
    
    return NextResponse.json({
      success: true,
      message: 'Tournament data migration completed',
      results: {
        totalStatsCreated,
        totalHistoryCreated,
        processedTournaments,
      },
      finalCounts: {
        playerStats: await prisma.playerStats.count(),
        careerHistory: await prisma.playerCareerHistory.count(),
      }
    });
    
  } catch (error) {
    console.error('Error during migration:', error);
    return NextResponse.json({ error: 'Migration failed', details: error.message }, { status: 500 });
  }
}