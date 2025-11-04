const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkTimelineData() {
  try {
    console.log('🔍 Checking timeline data for actual stats...');
    
    // Get a match with timeline data
    const match = await prisma.tournamentMatch.findFirst({
      where: { 
        matchData: { not: null },
        status: 'finished'
      },
      include: {
        tournament: { select: { name: true } }
      }
    });
    
    const matchData = match.matchData;
    console.log(`\n🏏 Analyzing match: ${match.tournament.name}`);
    
    if (matchData.innings && matchData.innings.length > 0) {
      console.log(`📊 Found ${matchData.innings.length} innings`);
      
      // Analyze first innings
      const firstInnings = matchData.innings[0];
      console.log(`\n📋 First innings:`);
      console.log(`   Batting team: ${firstInnings.battingTeam?.name || 'Unknown'}`);
      console.log(`   Score: ${firstInnings.score}/${firstInnings.wickets}`);
      console.log(`   Timeline balls: ${firstInnings.timeline?.length || 0}`);
      
      if (firstInnings.timeline && firstInnings.timeline.length > 0) {
        console.log(`\n🎯 Analyzing timeline data...`);
        
        // Count stats from timeline
        const playerStats = {};
        
        firstInnings.timeline.forEach(ball => {
          // Batting stats
          if (ball.batsmanId) {
            if (!playerStats[ball.batsmanId]) {
              playerStats[ball.batsmanId] = { 
                runs: 0, ballsFaced: 0, fours: 0, sixes: 0,
                wickets: 0, ballsBowled: 0, runsConceded: 0 
              };
            }
            
            if (ball.event === 'run' || ball.event === 'lb' || ball.event === 'b' || ball.event === 'w') {
              playerStats[ball.batsmanId].runs += ball.runs || 0;
              if (ball.event !== 'lb' && ball.event !== 'b' && ball.event !== 'w') {
                playerStats[ball.batsmanId].ballsFaced += 1;
              }
              if (ball.runs === 4) playerStats[ball.batsmanId].fours += 1;
              if (ball.runs === 6) playerStats[ball.batsmanId].sixes += 1;
            }
          }
          
          // Bowling stats
          if (ball.bowlerId) {
            if (!playerStats[ball.bowlerId]) {
              playerStats[ball.bowlerId] = { 
                runs: 0, ballsFaced: 0, fours: 0, sixes: 0,
                wickets: 0, ballsBowled: 0, runsConceded: 0 
              };
            }
            
            if (ball.event !== 'wd' && ball.event !== 'nb') {
              playerStats[ball.bowlerId].ballsBowled += 1;
            }
            playerStats[ball.bowlerId].runsConceded += (ball.runs || 0) + (ball.extras || 0);
            if (ball.isWicket) {
              playerStats[ball.bowlerId].wickets += 1;
            }
          }
        });
        
        console.log(`\n📊 Calculated stats from timeline:`);
        Object.entries(playerStats).forEach(([playerId, stats]) => {
          if (stats.runs > 0 || stats.wickets > 0 || stats.ballsFaced > 0) {
            console.log(`   Player ${playerId}: ${stats.runs}R/${stats.ballsFaced}B, ${stats.wickets}W/${stats.ballsBowled}balls`);
          }
        });
        
        // Show sample timeline entries
        console.log(`\n🎯 Sample timeline entries:`);
        firstInnings.timeline.slice(0, 5).forEach((ball, i) => {
          console.log(`   Ball ${i + 1}:`, JSON.stringify(ball, null, 2));
        });
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkTimelineData();