const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixAnuraagMigration() {
  try {
    console.log('🔧 Fixing Anuraag migration...');
    
    // Step 1: Clear ALL existing player stats and career history
    console.log('🧹 Clearing existing data...');
    await prisma.playerStats.deleteMany({});
    await prisma.playerCareerHistory.deleteMany({});
    
    // Step 2: Create a proper mapping of match players to database players
    console.log('🔍 Creating player mapping...');
    
    // Get all matches
    const matches = await prisma.tournamentMatch.findMany({
      where: { 
        matchData: { not: null },
        status: 'finished'
      },
      include: {
        tournament: { select: { name: true } }
      }
    });
    
    console.log(`📊 Processing ${matches.length} matches...`);
    
    let totalStatsCreated = 0;
    const playerMappings = new Map(); // matchPlayerId -> dbPlayerId
    
    for (const match of matches) {
      const matchData = match.matchData;
      
      if (matchData.teams && Array.isArray(matchData.teams)) {
        for (const team of matchData.teams) {
          console.log(`\n👥 Processing team: ${team.name}`);
          
          // Find the database team
          const dbTeam = await prisma.team.findFirst({
            where: { name: team.name }
          });
          
          if (!dbTeam) {
            console.log(`   ❌ Team not found in DB: ${team.name}`);
            continue;
          }
          
          if (team.players && Array.isArray(team.players)) {
            for (const player of team.players) {
              // Create a unique key for this player in this context
              const playerKey = `${player.name}_${team.name}`;
              
              // Try to find the database player
              let dbPlayer = null;
              
              // Special handling for Anuraag
              if (player.name === 'Anuraag') {
                if (team.name === 'Anuraag Challengers') {
                  // This is the REAL Anuraag - find him in DB
                  dbPlayer = await prisma.player.findFirst({
                    where: { name: 'Anuraag' }
                  });
                  console.log(`   ✅ Found REAL Anuraag for Anuraag Challengers: DB ID ${dbPlayer?.id}`);
                } else {
                  // This is a different Anuraag - skip or find by team context
                  console.log(`   ⏭️  Skipping Anuraag from ${team.name} (not the real one)`);
                  continue;
                }
              } else {
                // For other players, find by name
                dbPlayer = await prisma.player.findFirst({
                  where: { name: player.name }
                });
              }
              
              if (!dbPlayer) {
                console.log(`   ❌ Player not found in DB: ${player.name}`);
                continue;
              }
              
              // Store the mapping
              playerMappings.set(player.id, dbPlayer.id);
              
              // Calculate stats from timeline
              let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
              let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;
              
              if (matchData.innings && Array.isArray(matchData.innings)) {
                for (const innings of matchData.innings) {
                  if (innings.timeline && Array.isArray(innings.timeline)) {
                    let overBalls = 0, overRuns = 0;
                    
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
                        
                        if (ball.isWicket) wickets += 1;
                        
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
              
              // Only create stats if player participated
              if (runs > 0 || wickets > 0 || ballsFaced > 0 || ballsBowled > 0) {
                const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
                const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;
                
                await prisma.playerStats.create({
                  data: {
                    tournamentMatchId: match.id,
                    playerId: dbPlayer.id,
                    teamId: dbTeam.id,
                    tournamentId: match.tournamentId,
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
                    matchType: match.tournament.name.includes('T20') ? 'T20' : 'T20',
                  }
                });
                
                totalStatsCreated++;
                
                if (player.name === 'Anuraag' && team.name === 'Anuraag Challengers') {
                  console.log(`   ✅ Created stats for REAL Anuraag: ${runs}R/${ballsFaced}B, ${wickets}W`);
                }
              }
            }
          }
        }
      }
    }
    
    console.log(`\n🎉 Fixed migration completed!`);
    console.log(`📊 Total stats created: ${totalStatsCreated}`);
    
    // Check Anuraag's data now
    const anuraag = await prisma.player.findFirst({
      where: { name: 'Anuraag' }
    });
    
    if (anuraag) {
      const anuraagStats = await prisma.playerStats.findMany({
        where: { playerId: anuraag.id },
        include: {
          team: { select: { name: true } }
        }
      });
      
      let totalRuns = 0, totalBalls = 0, totalWickets = 0;
      anuraagStats.forEach(stat => {
        totalRuns += stat.runs;
        totalBalls += stat.ballsFaced;
        totalWickets += stat.wickets;
      });
      
      console.log(`\n📊 Anuraag's corrected stats:`);
      console.log(`   Total matches: ${anuraagStats.length}`);
      console.log(`   Total runs: ${totalRuns}`);
      console.log(`   Total balls: ${totalBalls}`);
      console.log(`   Total wickets: ${totalWickets}`);
      console.log(`   Strike rate: ${totalBalls > 0 ? (totalRuns / totalBalls * 100).toFixed(1) : 0}`);
      
      console.log(`\n📊 Teams Anuraag played for:`);
      const teams = {};
      anuraagStats.forEach(stat => {
        const teamName = stat.team?.name || 'Unknown';
        teams[teamName] = (teams[teamName] || 0) + 1;
      });
      Object.entries(teams).forEach(([team, count]) => {
        console.log(`   ${team}: ${count} matches`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixAnuraagMigration();