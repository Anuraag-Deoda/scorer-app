const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function findMatchWithStats() {
  try {
    console.log('🔍 Looking for matches with actual player stats...');
    
    // Get several matches
    const matches = await prisma.tournamentMatch.findMany({
      where: { 
        matchData: { not: null },
        status: 'finished' // Only completed matches
      },
      take: 10,
      include: {
        tournament: { select: { name: true } }
      }
    });
    
    console.log(`📊 Checking ${matches.length} completed matches...`);
    
    for (const match of matches) {
      const matchData = match.matchData;
      console.log(`\n🏏 Match: ${match.tournament.name} - ${match.id}`);
      console.log(`   Status: ${match.status}`);
      
      if (matchData && matchData.teams) {
        let foundStats = false;
        
        for (const team of matchData.teams) {
          for (const player of team.players.slice(0, 3)) { // Check first 3 players
            const runs = player.batting?.runs || 0;
            const wickets = player.bowling?.wickets || 0;
            const ballsFaced = player.batting?.ballsFaced || 0;
            const ballsBowled = player.bowling?.ballsBowled || 0;
            
            if (runs > 0 || wickets > 0 || ballsFaced > 0 || ballsBowled > 0) {
              console.log(`   ✅ Found stats! ${player.name}: ${runs}R, ${ballsFaced}B, ${wickets}W, ${ballsBowled}balls`);
              foundStats = true;
              
              // Show the full player object for this one
              console.log(`   📋 Full player data:`, JSON.stringify(player, null, 2));
              break;
            }
          }
          if (foundStats) break;
        }
        
        if (!foundStats) {
          console.log(`   ❌ No stats found in this match`);
        } else {
          // This match has stats, let's use it for migration test
          console.log(`\n🎯 This match has stats! Let's check the structure...`);
          
          // Check match result
          if (matchData.result) {
            console.log(`   Result: ${JSON.stringify(matchData.result)}`);
          }
          
          // Check innings
          if (matchData.innings) {
            console.log(`   Innings: ${matchData.innings.length}`);
            matchData.innings.forEach((innings, i) => {
              console.log(`     Innings ${i + 1}: ${innings.score}/${innings.wickets} in ${innings.overs} overs`);
            });
          }
          
          break; // Found a good match, stop here
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

findMatchWithStats();