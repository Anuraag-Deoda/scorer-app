import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function cleanupDuplicatePlayers() {
  console.log('🔍 Starting duplicate player cleanup...');
  
  try {
    // First, let's see the current state
    const totalPlayers = await prisma.player.count();
    console.log(`📊 Total players before cleanup: ${totalPlayers}`);
    
    // Find all players grouped by name
    const playersByName = await prisma.player.groupBy({
      by: ['name'],
      _count: {
        id: true,
      },
      having: {
        id: {
          _count: {
            gt: 1, // Only names with more than 1 player
          },
        },
      },
    });
    
    console.log(`🔍 Found ${playersByName.length} names with duplicates`);
    
    let totalDeleted = 0;
    
    for (const group of playersByName) {
      const playerName = group.name;
      const duplicateCount = group._count.id;
      
      console.log(`\n👤 Processing "${playerName}" (${duplicateCount} duplicates)`);
      
      // Get all players with this name, ordered by creation date (keep the oldest)
      const duplicatePlayers = await prisma.player.findMany({
        where: { name: playerName },
        orderBy: { createdAt: 'asc' }, // Keep the first created
        include: {
          _count: {
            select: {
              playerStats: true,
              careerHistory: true,
              achievements: true,
              transfers: true,
            }
          }
        }
      });
      
      // Keep the first player (oldest), delete the rest
      const playerToKeep = duplicatePlayers[0];
      const playersToDelete = duplicatePlayers.slice(1);
      
      console.log(`   ✅ Keeping player ID ${playerToKeep.id} (created: ${playerToKeep.createdAt})`);
      console.log(`   📊 Stats: ${playerToKeep._count.playerStats} matches, ${playerToKeep._count.careerHistory} career records`);
      
      // Before deleting, let's merge any important data
      for (const playerToDelete of playersToDelete) {
        console.log(`   🗑️  Deleting player ID ${playerToDelete.id}`);
        
        // Update any references to point to the player we're keeping
        try {
          // Update PlayerStats records
          await prisma.playerStats.updateMany({
            where: { playerId: playerToDelete.id },
            data: { playerId: playerToKeep.id }
          });
          
          // Update Ball records (batsman)
          await prisma.ball.updateMany({
            where: { batsmanId: playerToDelete.id },
            data: { batsmanId: playerToKeep.id }
          });
          
          // Update Ball records (bowler)
          await prisma.ball.updateMany({
            where: { bowlerId: playerToDelete.id },
            data: { bowlerId: playerToKeep.id }
          });
          
          // Update Ball records (fielder)
          await prisma.ball.updateMany({
            where: { fielderId: playerToDelete.id },
            data: { fielderId: playerToKeep.id }
          });
          
          // Update TeamPlayer records
          await prisma.teamPlayer.updateMany({
            where: { playerId: playerToDelete.id },
            data: { playerId: playerToKeep.id }
          });
          
          // Update TournamentTeamPlayer records
          await prisma.tournamentTeamPlayer.updateMany({
            where: { playerId: playerToDelete.id },
            data: { playerId: playerToKeep.id }
          });
          
          // For CareerHistory, Achievements, and Transfers, we need to be more careful
          // as they might have unique constraints
          
          // Handle PlayerCareerHistory - merge or update
          const careerHistories = await prisma.playerCareerHistory.findMany({
            where: { playerId: playerToDelete.id }
          });
          
          for (const history of careerHistories) {
            // Check if the player we're keeping already has a record for this tournament+team
            const existingHistory = await prisma.playerCareerHistory.findUnique({
              where: {
                playerId_tournamentId_teamId: {
                  playerId: playerToKeep.id,
                  tournamentId: history.tournamentId,
                  teamId: history.teamId,
                }
              }
            });
            
            if (existingHistory) {
              // Merge the stats
              await prisma.playerCareerHistory.update({
                where: { id: existingHistory.id },
                data: {
                  matchesPlayed: existingHistory.matchesPlayed + history.matchesPlayed,
                  runs: existingHistory.runs + history.runs,
                  ballsFaced: existingHistory.ballsFaced + history.ballsFaced,
                  fours: existingHistory.fours + history.fours,
                  sixes: existingHistory.sixes + history.sixes,
                  wickets: existingHistory.wickets + history.wickets,
                  ballsBowled: existingHistory.ballsBowled + history.ballsBowled,
                  runsConceded: existingHistory.runsConceded + history.runsConceded,
                  maidens: existingHistory.maidens + history.maidens,
                  catches: existingHistory.catches + history.catches,
                  stumpings: existingHistory.stumpings + history.stumpings,
                  runOuts: existingHistory.runOuts + history.runOuts,
                  manOfMatchAwards: existingHistory.manOfMatchAwards + history.manOfMatchAwards,
                }
              });
              
              // Delete the duplicate history
              await prisma.playerCareerHistory.delete({
                where: { id: history.id }
              });
            } else {
              // Just update the playerId
              await prisma.playerCareerHistory.update({
                where: { id: history.id },
                data: { playerId: playerToKeep.id }
              });
            }
          }
          
          // Handle PlayerAchievement - just update playerId
          await prisma.playerAchievement.updateMany({
            where: { playerId: playerToDelete.id },
            data: { playerId: playerToKeep.id }
          });
          
          // Handle PlayerTransfer - just update playerId
          await prisma.playerTransfer.updateMany({
            where: { playerId: playerToDelete.id },
            data: { playerId: playerToKeep.id }
          });
          
          console.log(`   ✅ Updated all references for player ${playerToDelete.id}`);
          
        } catch (error) {
          console.error(`   ❌ Error updating references for player ${playerToDelete.id}:`, error);
        }
        
        // Finally, delete the duplicate player
        try {
          await prisma.player.delete({
            where: { id: playerToDelete.id }
          });
          totalDeleted++;
          console.log(`   ✅ Deleted duplicate player ${playerToDelete.id}`);
        } catch (error) {
          console.error(`   ❌ Error deleting player ${playerToDelete.id}:`, error);
        }
      }
    }
    
    // Final count
    const finalPlayerCount = await prisma.player.count();
    console.log(`\n🎉 Cleanup completed!`);
    console.log(`📊 Players before: ${totalPlayers}`);
    console.log(`📊 Players after: ${finalPlayerCount}`);
    console.log(`🗑️  Total deleted: ${totalDeleted}`);
    console.log(`✅ Duplicates removed: ${totalPlayers - finalPlayerCount}`);
    
    // Verify no duplicates remain
    const remainingDuplicates = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } }
    });
    
    if (remainingDuplicates.length === 0) {
      console.log(`✅ Success: No duplicate names remain!`);
    } else {
      console.log(`⚠️  Warning: ${remainingDuplicates.length} names still have duplicates`);
    }
    
  } catch (error) {
    console.error('❌ Error during cleanup:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Also create a function to just check duplicates without deleting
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
    for (const duplicate of duplicateNames.slice(0, 10)) { // Show top 10
      console.log(`   "${duplicate.name}": ${duplicate._count.id} copies`);
      totalDuplicates += duplicate._count.id - 1; // -1 because we keep one
    }
    
    if (duplicateNames.length > 10) {
      console.log(`   ... and ${duplicateNames.length - 10} more names with duplicates`);
    }
    
    console.log(`🗑️  Total duplicates that can be removed: ${totalDuplicates}`);
    console.log(`📊 Expected final count: ${totalPlayers - totalDuplicates}`);
    
  } catch (error) {
    console.error('❌ Error checking duplicates:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the appropriate function based on command line argument
const action = process.argv[2];

if (action === 'check') {
  checkDuplicates();
} else if (action === 'clean') {
  cleanupDuplicatePlayers();
} else {
  console.log('Usage:');
  console.log('  npm run cleanup-players check  - Check for duplicates without deleting');
  console.log('  npm run cleanup-players clean  - Remove duplicate players');
}