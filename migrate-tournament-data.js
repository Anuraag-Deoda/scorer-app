const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function analyzeTournamentData() {
  console.log('🔍 Analyzing existing tournament data...');
  
  try {
    // Check tournaments
    const tournaments = await prisma.tournament.findMany({
      include: {
        teams: {
          include: {
            team: true,
            players: {
              include: {
                player: true
              }
            }
          }
        },
        matches: {
          include: {
            team1: true,
            team2: true
          }
        }
      }
    });
    
    console.log(`📊 Found ${tournaments.length} tournaments`);
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 Tournament: ${tournament.name}`);
      console.log(`   Status: ${tournament.status}`);
      console.log(`   Teams: ${tournament.teams.length}`);
      console.log(`   Matches: ${tournament.matches.length}`);
      
      // Check for match data
      let matchesWithData = 0;
      for (const match of tournament.matches) {
        if (match.matchData) {
          matchesWithData++;
        }
      }
      console.log(`   Matches with data: ${matchesWithData}`);
      
      // Show team players
      tournament.teams.forEach((tournamentTeam, index) => {
        console.log(`   Team ${index + 1}: ${tournamentTeam.team.name} (${tournamentTeam.players.length} players)`);
        if (tournamentTeam.players.length > 0) {
          const playerNames = tournamentTeam.players.slice(0, 5).map(p => p.player.name).join(', ');
          console.log(`     Players: ${playerNames}${tournamentTeam.players.length > 5 ? '...' : ''}`);
        }
      });
    }
    
    // Check existing player stats
    const playerStats = await prisma.playerStats.count();
    const careerHistory = await prisma.playerCareerHistory.count();
    
    console.log(`\n📊 Current Data:`);
    console.log(`   PlayerStats records: ${playerStats}`);
    console.log(`   CareerHistory records: ${careerHistory}`);
    
    return tournaments;
    
  } catch (error) {
    console.error('❌ Error analyzing data:', error);
    throw error;
  }
}

async function migrateTournamentPlayerData() {
  console.log('🔄 Starting tournament player data migration...');
  
  try {
    const tournaments = await analyzeTournamentData();
    
    if (tournaments.length === 0) {
      console.log('⚠️  No tournaments found to migrate');
      return;
    }
    
    let totalStatsCreated = 0;
    let totalHistoryCreated = 0;
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 Processing tournament: ${tournament.name}`);
      
      // Process each team in the tournament
      for (const tournamentTeam of tournament.teams) {
        console.log(`   📋 Processing team: ${tournamentTeam.team.name}`);
        
        // Process each player in the team
        for (const tournamentPlayer of tournamentTeam.players) {
          const player = tournamentPlayer.player;
          
          // Check if career history already exists
          const existingHistory = await prisma.playerCareerHistory.findUnique({
            where: {
              playerId_tournamentId_teamId: {
                playerId: player.id,
                tournamentId: tournament.id,
                teamId: tournamentTeam.teamId,
              }
            }
          });
          
          if (!existingHistory) {
            // Create career history record
            await prisma.playerCareerHistory.create({
              data: {
                playerId: player.id,
                tournamentId: tournament.id,
                teamId: tournamentTeam.teamId,
                matchesPlayed: 0, // Will be updated when we process matches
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
                role: player.role,
              }
            });
            totalHistoryCreated++;
            console.log(`     ✅ Created career history for ${player.name}`);
          }
        }
      }
      
      // Process matches with data
      const matchesWithData = tournament.matches.filter(m => m.matchData);
      console.log(`   🏏 Processing ${matchesWithData.length} matches with data`);
      
      for (const match of matchesWithData) {
        try {
          const matchData = match.matchData;
          
          if (matchData && matchData.teams) {
            // Process each team's players in the match
            for (const team of matchData.teams) {
              if (team.players) {
                for (const player of team.players) {
                  // Calculate player stats from match data
                  let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
                  let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;
                  
                  if (matchData.innings) {
                    matchData.innings.forEach(innings => {
                      if (innings.timeline) {
                        let overBalls = 0;
                        let overRuns = 0;
                        
                        innings.timeline.forEach(ball => {
                          // Batting stats
                          if (ball.batsmanId === player.id) {
                            if (ball.event === 'run') {
                              runs += ball.runs || 0;
                              ballsFaced += 1;
                              if (ball.runs === 4) fours += 1;
                              if (ball.runs === 6) sixes += 1;
                            } else if (['lb', 'b', 'w'].includes(ball.event)) {
                              ballsFaced += 1;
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
                            
                            if (overBalls === 6) {
                              if (overRuns === 0) maidens += 1;
                              overBalls = 0;
                              overRuns = 0;
                            }
                          }
                        });
                      }
                    });
                  }
                  
                  // Only create stats if player actually played
                  if (runs > 0 || wickets > 0 || ballsFaced > 0 || ballsBowled > 0) {
                    const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
                    const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;
                    const battingAverage = ballsFaced > 0 ? runs / ballsFaced * 100 : 0;
                    const bowlingAverage = wickets > 0 ? runsConceded / wickets : 0;
                    
                    // Create PlayerStats record
                    await prisma.playerStats.create({
                      data: {
                        tournamentMatchId: match.id,
                        playerId: player.id,
                        teamId: team.id,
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
                        battingAverage,
                        bowlingAverage,
                        isSubstitute: player.isSubstitute || false,
                        isImpactPlayer: player.isImpactPlayer || false,
                        isManOfMatch: matchData.manOfMatch?.playerId === player.id,
                        matchDate: match.completedDate || match.scheduledDate || new Date(),
                        venue: match.venue || 'Unknown',
                        matchType: tournament.matchType || 'T20',
                      }
                    });
                    totalStatsCreated++;
                    
                    // Update career history
                    await prisma.playerCareerHistory.updateMany({
                      where: {
                        playerId: player.id,
                        tournamentId: tournament.id,
                        teamId: team.id,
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
                        manOfMatchAwards: matchData.manOfMatch?.playerId === player.id ? { increment: 1 } : undefined,
                      }
                    });
                    
                    console.log(`     ✅ Created stats for ${player.name}: ${runs}R, ${wickets}W`);
                  }
                }
              }
            }
          }
        } catch (error) {
          console.error(`     ❌ Error processing match ${match.id}:`, error.message);
        }
      }
    }
    
    // Update career averages
    console.log('\n🔄 Updating career averages...');
    const careerHistories = await prisma.playerCareerHistory.findMany();
    
    for (const history of careerHistories) {
      const newBattingAverage = history.ballsFaced > 0 ? 
        (history.runs / history.ballsFaced) * 100 : null;
      const newBowlingAverage = history.wickets > 0 ? 
        history.runsConceded / history.wickets : null;
      const newStrikeRate = history.ballsFaced > 0 ? 
        (history.runs / history.ballsFaced) * 100 : null;
      const newEconomyRate = history.ballsBowled > 0 ? 
        (history.runsConceded / history.ballsBowled) * 6 : null;

      await prisma.playerCareerHistory.update({
        where: { id: history.id },
        data: {
          battingAverage: newBattingAverage,
          bowlingAverage: newBowlingAverage,
          strikeRate: newStrikeRate,
          economyRate: newEconomyRate,
        }
      });
    }
    
    console.log(`\n🎉 Migration completed!`);
    console.log(`📊 Created ${totalStatsCreated} PlayerStats records`);
    console.log(`📊 Created ${totalHistoryCreated} CareerHistory records`);
    
    // Final verification
    const finalStats = await prisma.playerStats.count();
    const finalHistory = await prisma.playerCareerHistory.count();
    
    console.log(`📊 Total PlayerStats: ${finalStats}`);
    console.log(`📊 Total CareerHistory: ${finalHistory}`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Main execution
async function main() {
  const action = process.argv[2];
  
  if (action === 'analyze') {
    await analyzeTournamentData();
  } else if (action === 'migrate') {
    await migrateTournamentPlayerData();
  } else {
    console.log('Usage:');
    console.log('  node migrate-tournament-data.js analyze  - Analyze existing tournament data');
    console.log('  node migrate-tournament-data.js migrate  - Migrate tournament data to career system');
  }
}

main();