const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function cleanupDuplicatePlayers() {
  try {
    console.log('🧹 Cleaning up duplicate players created by mistake...');
    
    // Get all players
    const allPlayers = await prisma.player.findMany({
      include: {
        playerStats: true,
        tournamentTeamPlayers: true
      }
    });
    
    console.log(`📊 Found ${allPlayers.length} total players`);
    
    // Group players by name (case-insensitive)
    const playersByName = new Map();
    
    allPlayers.forEach(player => {
      const normalizedName = player.name.toLowerCase();
      if (!playersByName.has(normalizedName)) {
        playersByName.set(normalizedName, []);
      }
      playersByName.get(normalizedName).push(player);
    });
    
    console.log(`📊 Found ${playersByName.size} unique player names`);
    
    // Find duplicates and identify which ones to delete
    const playersToDelete = [];
    
    for (const [playerName, players] of playersByName.entries()) {
      if (players.length > 1) {
        console.log(`\n👥 Duplicate players found for "${playerName}":`);
        
        // Sort by creation date (older first) and stats
        players.sort((a, b) => {
          // Prefer players with stats
          const aHasStats = a.playerStats.length > 0;
          const bHasStats = b.playerStats.length > 0;
          
          if (aHasStats && !bHasStats) return -1;
          if (!aHasStats && bHasStats) return 1;
          
          // If both have stats or both don't, prefer older player
          return new Date(a.createdAt) - new Date(b.createdAt);
        });
        
        // Keep the first one (oldest with stats), mark others for deletion
        const keepPlayer = players[0];
        const deleteList = players.slice(1);
        
        console.log(`  ✅ KEEP: ${keepPlayer.name} (ID: ${keepPlayer.id}) - Created: ${keepPlayer.createdAt}, Stats: ${keepPlayer.playerStats.length}`);
        
        deleteList.forEach(player => {
          console.log(`  ❌ DELETE: ${player.name} (ID: ${player.id}) - Created: ${player.createdAt}, Stats: ${player.playerStats.length}`);
          playersToDelete.push(player);
        });
      }
    }
    
    console.log(`\n🗑️  Found ${playersToDelete.length} duplicate players to delete`);
    
    if (playersToDelete.length === 0) {
      console.log('✅ No duplicate players found - database is clean!');
      return;
    }
    
    // Delete the duplicate players
    console.log('\n🧹 Deleting duplicate players...');
    
    for (const player of playersToDelete) {
      try {
        // First delete related records
        await prisma.tournamentTeamPlayer.deleteMany({
          where: { playerId: player.id }
        });
        
        await prisma.playerStats.deleteMany({
          where: { playerId: player.id }
        });
        
        // Then delete the player
        await prisma.player.delete({
          where: { id: player.id }
        });
        
        console.log(`  ✅ Deleted ${player.name} (ID: ${player.id})`);
      } catch (error) {
        console.log(`  ❌ Failed to delete ${player.name} (ID: ${player.id}): ${error.message}`);
      }
    }
    
    console.log('\n🎉 Cleanup completed!');
    console.log(`✅ Deleted ${playersToDelete.length} duplicate players`);
    console.log('✅ Database is now clean with unique players only');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

cleanupDuplicatePlayers();