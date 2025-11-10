const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugTournaments() {
  try {
    console.log('🔍 Debugging tournament data...');
    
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
    
    console.log(`📊 Found ${tournaments.length} tournaments in database`);
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 Tournament: ${tournament.name} (ID: ${tournament.id})`);
      console.log(`  Status: ${tournament.status}`);
      console.log(`  Type: ${tournament.tournamentType}`);
      console.log(`  Teams: ${tournament.teams.length}`);
      
      for (const tournamentTeam of tournament.teams) {
        const playerCount = tournamentTeam.players.length;
        console.log(`    👥 ${tournamentTeam.team.name}: ${playerCount} players`);
        
        if (playerCount < 11) {
          console.log(`      ⚠️  NEEDS ${11 - playerCount} MORE PLAYERS (minimum for matches)`);
        } else if (playerCount > 15) {
          console.log(`      ⚠️  HAS ${playerCount} PLAYERS (recommended max: 15)`);
        } else {
          console.log(`      ✅ GOOD SQUAD SIZE (${playerCount} players)`);
        }
        
        // Show first few players
        const playerNames = tournamentTeam.players.slice(0, 5).map(p => p.player.name).join(', ');
        if (playerNames) {
          console.log(`      Players: ${playerNames}${tournamentTeam.players.length > 5 ? '...' : ''}`);
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugTournaments();