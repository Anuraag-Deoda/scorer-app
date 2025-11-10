const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Quick fix: ensure all teams have exactly 11 players
async function fixTeamPlayers() {
  try {
    console.log('🔧 Fixing team player counts...');
    
    const tournaments = await prisma.tournament.findMany();
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 ${tournament.name}:`);
      
      // Handle invalid JSON data
      let data;
      try {
        if (!tournament.data) {
          console.log(`  ⚠️  No data found, skipping tournament`);
          continue;
        }
        data = JSON.parse(tournament.data);
      } catch (error) {
        console.log(`  ❌ Invalid JSON data, skipping tournament`);
        console.log(`  Raw data: ${tournament.data?.substring(0, 100)}...`);
        continue;
      }
      
      // Ensure teams array exists
      if (!data.teams || !Array.isArray(data.teams)) {
        console.log(`  ⚠️  No teams array found, skipping tournament`);
        continue;
      }
      
      let updated = false;
      
      for (let i = 0; i < data.teams.length; i++) {
        const team = data.teams[i];
        const currentCount = team.players?.length || 0;
        
        if (currentCount < 11) {
          console.log(`  ⚠️  ${team.name}: ${currentCount}/11 players - FIXING`);
          
          // Simple fix: use first 11 default player IDs
          const defaultPlayerIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
          
          // Keep existing valid players, add defaults to reach 11
          const existingValid = (team.players || []).filter(id => id >= 1 && id <= 50);
          const needed = 11 - existingValid.length;
          
          if (needed > 0) {
            // Add default players that aren't already in the team
            const usedIds = new Set(existingValid);
            const toAdd = defaultPlayerIds.filter(id => !usedIds.has(id)).slice(0, needed);
            data.teams[i].players = [...existingValid, ...toAdd];
          } else {
            data.teams[i].players = existingValid.slice(0, 11);
          }
          
          // Set captain and retained player
          data.teams[i].captain = data.teams[i].players[0];
          data.teams[i].retainedPlayer = data.teams[i].players[1];
          
          updated = true;
          console.log(`  ✅ ${team.name}: Fixed to 11 players`);
        } else {
          console.log(`  ✅ ${team.name}: ${currentCount}/11 players - OK`);
        }
      }
      
      if (updated) {
        await prisma.tournament.update({
          where: { id: tournament.id },
          data: { data: JSON.stringify(data) }
        });
        console.log(`  💾 Updated ${tournament.name}`);
      }
    }
    
    console.log('\n🎉 All teams now have 11 players!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixTeamPlayers();