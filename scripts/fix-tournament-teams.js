const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Default players list
const DEFAULT_PLAYERS = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40,
  41, 42, 43, 44, 45, 46, 47, 48, 49, 50
];

async function fixTournamentTeams() {
  try {
    console.log('🔧 Fixing tournament team players...');
    
    // Get all tournaments with their teams and players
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
        }
      }
    });
    
    console.log(`📊 Found ${tournaments.length} tournaments`);
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 Tournament: ${tournament.name}`);
      console.log(`  Teams: ${tournament.teams.length}`);
      
      for (const tournamentTeam of tournament.teams) {
        const currentPlayerCount = tournamentTeam.players.length;
        console.log(`  👥 Team: ${tournamentTeam.team.name} - ${currentPlayerCount} players`);
        
        if (currentPlayerCount < 11) {
          console.log(`    ⚠️  Need to add ${11 - currentPlayerCount} more players`);
          
          // Get existing player IDs
          const existingPlayerIds = tournamentTeam.players.map(p => p.playerId);
          
          // Find available default players
          const availablePlayerIds = DEFAULT_PLAYERS.filter(id => !existingPlayerIds.includes(id));
          
          // Add players to reach 11
          const playersToAdd = availablePlayerIds.slice(0, 11 - currentPlayerCount);
          
          for (const playerId of playersToAdd) {
            try {
              await prisma.tournamentTeamPlayer.create({
                data: {
                  tournamentTeamId: tournamentTeam.id,
                  playerId: playerId
                }
              });
              
              // Get player name for logging
              const player = await prisma.player.findUnique({
                where: { id: playerId }
              });
              
              console.log(`    ✅ Added ${player?.name || `Player ${playerId}`} (ID: ${playerId})`);
            } catch (error) {
              console.log(`    ❌ Failed to add player ${playerId}: ${error.message}`);
            }
          }
          
          console.log(`    ✅ Team ${tournamentTeam.team.name} now has ${currentPlayerCount + playersToAdd.length} players`);
        } else {
          console.log(`    ✅ Team ${tournamentTeam.team.name} already has enough players`);
        }
      }
    }
    
    console.log('\n🎉 Tournament team repair completed!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixTournamentTeams();