const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkDuplicates() {
  console.log('🔍 Checking for duplicate players...');
  
  try {
    const totalPlayers = await prisma.player.count();
    console.log(`📊 Total players: ${totalPlayers}`);
    
    const duplicateNames = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
      orderBy: { _count: { id: 'desc' } }
    });
    
    console.log(`🔍 Found ${duplicateNames.length} names with duplicates:`);
    
    let totalDuplicates = 0;
    for (const duplicate of duplicateNames.slice(0, 20)) { // Show top 20
      console.log(`   "${duplicate.name}": ${duplicate._count.id} copies`);
      totalDuplicates += duplicate._count.id - 1; // -1 because we keep one
    }
    
    if (duplicateNames.length > 20) {
      console.log(`   ... and ${duplicateNames.length - 20} more names with duplicates`);
    }
    
    console.log(`🗑️  Total duplicates that can be removed: ${totalDuplicates}`);
    console.log(`📊 Expected final count: ${totalPlayers - totalDuplicates}`);
    
    return { totalPlayers, duplicateNames, totalDuplicates };
    
  } catch (error) {
    console.error('❌ Error checking duplicates:', error);
    throw error;
  }
}

async function cleanupDuplicates() {
  console.log('🧹 Starting duplicate cleanup...');
  
  try {
    // First check what we're dealing with
    const { totalPlayers, duplicateNames, totalDuplicates } = await checkDuplicates();
    
    if (duplicateNames.length === 0) {
      console.log('✅ No duplicates found!');
      return;
    }
    
    console.log(`\n⚠️  About to delete ${totalDuplicates} duplicate players`);
    console.log('🔄 Starting cleanup in 3 seconds...');
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    let deletedCount = 0;
    
    // Process each duplicate name
    for (let i = 0; i < duplicateNames.length; i++) {
      const duplicate = duplicateNames[i];
      const playerName = duplicate.name;
      const count = duplicate._count.id;
      
      console.log(`\n[${i + 1}/${duplicateNames.length}] Processing "${playerName}" (${count} copies)`);
      
      // Get all players with this name, ordered by ID (keep the lowest ID)
      const players = await prisma.player.findMany({
        where: { name: playerName },
        orderBy: { id: 'asc' }
      });
      
      const keepPlayer = players[0]; // Keep the first one (lowest ID)
      const deletePlayerIds = players.slice(1).map(p => p.id);
      
      console.log(`   ✅ Keeping player ID ${keepPlayer.id}`);
      console.log(`   🗑️  Deleting IDs: ${deletePlayerIds.join(', ')}`);
      
      // Update all references to point to the player we're keeping
      for (const deleteId of deletePlayerIds) {
        try {
          // Update PlayerStats
          const statsUpdated = await prisma.playerStats.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          // Update Ball records (batsman)
          await prisma.ball.updateMany({
            where: { batsmanId: deleteId },
            data: { batsmanId: keepPlayer.id }
          });
          
          // Update Ball records (bowler)
          await prisma.ball.updateMany({
            where: { bowlerId: deleteId },
            data: { bowlerId: keepPlayer.id }
          });
          
          // Update Ball records (fielder)
          await prisma.ball.updateMany({
            where: { fielderId: deleteId },
            data: { fielderId: keepPlayer.id }
          });
          
          // Update TeamPlayer records
          await prisma.teamPlayer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          // Update TournamentTeamPlayer records
          await prisma.tournamentTeamPlayer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          console.log(`   ✅ Updated ${statsUpdated.count} stats records for ID ${deleteId}`);
          
        } catch (error) {
          console.error(`   ❌ Error updating references for ID ${deleteId}:`, error.message);
        }
      }
      
      // Handle career history more carefully (due to unique constraints)
      for (const deleteId of deletePlayerIds) {
        try {
          const careerHistories = await prisma.playerCareerHistory.findMany({
            where: { playerId: deleteId }
          });
          
          for (const history of careerHistories) {
            // Check if keepPlayer already has this tournament+team combination
            const existing = await prisma.playerCareerHistory.findUnique({
              where: {
                playerId_tournamentId_teamId: {
                  playerId: keepPlayer.id,
                  tournamentId: history.tournamentId,
                  teamId: history.teamId,
                }
              }
            });
            
            if (existing) {
              // Merge the data
              await prisma.playerCareerHistory.update({
                where: { id: existing.id },
                data: {
                  matchesPlayed: existing.matchesPlayed + history.matchesPlayed,
                  runs: existing.runs + history.runs,
                  ballsFaced: existing.ballsFaced + history.ballsFaced,
                  fours: existing.fours + history.fours,
                  sixes: existing.sixes + history.sixes,
                  wickets: existing.wickets + history.wickets,
                  ballsBowled: existing.ballsBowled + history.ballsBowled,
                  runsConceded: existing.runsConceded + history.runsConceded,
                  maidens: existing.maidens + history.maidens,
                  manOfMatchAwards: existing.manOfMatchAwards + history.manOfMatchAwards,
                }
              });
              
              // Delete the duplicate
              await prisma.playerCareerHistory.delete({ where: { id: history.id } });
            } else {
              // Just update the playerId
              await prisma.playerCareerHistory.update({
                where: { id: history.id },
                data: { playerId: keepPlayer.id }
              });
            }
          }
          
          // Update achievements and transfers
          await prisma.playerAchievement.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          await prisma.playerTransfer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
        } catch (error) {
          console.error(`   ❌ Error handling career data for ID ${deleteId}:`, error.message);
        }
      }
      
      // Finally delete the duplicate players
      try {
        const deleteResult = await prisma.player.deleteMany({
          where: { id: { in: deletePlayerIds } }
        });
        
        deletedCount += deleteResult.count;
        console.log(`   ✅ Deleted ${deleteResult.count} duplicate players`);
        
      } catch (error) {
        console.error(`   ❌ Error deleting players:`, error.message);
      }
    }
    
    // Final summary
    const finalCount = await prisma.player.count();
    console.log(`\n🎉 Cleanup completed!`);
    console.log(`📊 Before: ${totalPlayers} players`);
    console.log(`📊 After: ${finalCount} players`);
    console.log(`🗑️  Deleted: ${deletedCount} duplicates`);
    
    // Verify no duplicates remain
    const remainingDuplicates = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } }
    });
    
    if (remainingDuplicates.length === 0) {
      console.log(`✅ Success: All duplicates removed!`);
    } else {
      console.log(`⚠️  Warning: ${remainingDuplicates.length} names still have duplicates`);
    }
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  }
}

// Main execution
async function main() {
  const action = process.argv[2];
  
  try {
    if (action === 'check') {
      await checkDuplicates();
    } else if (action === 'clean') {
      await cleanupDuplicates();
    } else {
      console.log('Usage:');
      console.log('  node cleanup-players.js check  - Check for duplicates');
      console.log('  node cleanup-players.js clean  - Remove duplicates');
    }
  } catch (error) {
    console.error('❌ Script failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();