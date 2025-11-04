const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugMigration() {
  try {
    console.log('🔍 Debugging migration process...');
    
    // Get a sample match
    const sampleMatch = await prisma.tournamentMatch.findFirst({
      where: { 
        matchData: { not: null }
      }
    });
    
    const matchData = sampleMatch.matchData;
    console.log('\n📊 Processing sample match...');
    
    if (matchData && matchData.teams && Array.isArray(matchData.teams)) {
      for (const team of matchData.teams) {
        console.log(`\n👥 Team: ${team.name} (ID: ${team.id})`);
        
        if (team.players && Array.isArray(team.players)) {
          console.log(`   Players: ${team.players.length}`);
          
          for (const player of team.players.slice(0, 3)) { // Just first 3 players
            console.log(`\n   🏏 Player: ${player.name} (ID: ${player.id})`);
            
            const runs = player.batting?.runs || 0;
            const ballsFaced = player.batting?.ballsFaced || 0;
            const fours = player.batting?.fours || 0;
            const sixes = player.batting?.sixes || 0;
            const wickets = player.bowling?.wickets || 0;
            const ballsBowled = player.bowling?.ballsBowled || 0;
            const runsConceded = player.bowling?.runsConceded || 0;
            const maidens = player.bowling?.maidens || 0;
            
            console.log(`      Batting: ${runs}R, ${ballsFaced}B, ${fours}x4, ${sixes}x6`);
            console.log(`      Bowling: ${wickets}W, ${ballsBowled}B, ${runsConceded}R, ${maidens}M`);
            
            // Check if player actually participated
            const participated = runs > 0 || wickets > 0 || ballsFaced > 0 || ballsBowled > 0;
            console.log(`      Participated: ${participated}`);
            
            if (participated) {
              console.log(`      ✅ Would create stats for this player`);
              
              // Check if player exists in database
              const dbPlayer = await prisma.player.findUnique({
                where: { id: player.id }
              });
              
              if (dbPlayer) {
                console.log(`      ✅ Player exists in DB: ${dbPlayer.name}`);
              } else {
                console.log(`      ❌ Player NOT found in DB with ID ${player.id}`);
              }
              
              // Check if team exists
              const dbTeam = await prisma.team.findUnique({
                where: { id: team.id }
              });
              
              if (dbTeam) {
                console.log(`      ✅ Team exists in DB: ${dbTeam.name}`);
              } else {
                console.log(`      ❌ Team NOT found in DB with ID ${team.id}`);
              }
            } else {
              console.log(`      ⏭️  Skipping - no participation`);
            }
          }
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugMigration();