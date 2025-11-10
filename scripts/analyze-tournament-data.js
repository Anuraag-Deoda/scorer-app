const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function analyzeTournamentData() {
  try {
    console.log('🔍 Analyzing tournament data structure...');
    
    // Get the specific tournament
    const tournament = await prisma.tournament.findFirst({
      where: { name: 'MITR Phase 6' },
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
    
    if (!tournament) {
      console.log('❌ Tournament "MITR Phase 6" not found');
      return;
    }
    
    console.log(`\n🏆 Tournament: ${tournament.name}`);
    console.log(`Status: ${tournament.status}`);
    console.log(`Teams in database: ${tournament.teams.length}`);
    
    // Show what's actually in the database
    for (const tournamentTeam of tournament.teams) {
      console.log(`\n👥 Team: ${tournamentTeam.team.name}`);
      console.log(`  Database team ID: ${tournamentTeam.team.id}`);
      console.log(`  Tournament team ID: ${tournamentTeam.id}`);
      console.log(`  Players in database: ${tournamentTeam.players.length}`);
      
      if (tournamentTeam.players.length > 0) {
        console.log(`  Player details:`);
        tournamentTeam.players.forEach((tp, index) => {
          console.log(`    ${index + 1}. ${tp.player.name} (ID: ${tp.player.id})`);
        });
      } else {
        console.log(`  ⚠️  NO PLAYERS FOUND IN DATABASE`);
      }
    }
    
    // Now let's see what the API would return
    console.log(`\n📡 What the API returns:`);
    const apiResponse = tournament.teams.map(tt => ({
      id: tt.team.id,
      name: tt.team.name,
      players: tt.players.map(tp => tp.player.id), // This is what the API returns
      playerNames: tt.players.map(tp => tp.player.name), // This is what we need to see
    }));
    
    apiResponse.forEach(team => {
      console.log(`  ${team.name}:`);
      console.log(`    Player IDs: [${team.players.join(', ')}]`);
      console.log(`    Player Names: [${team.playerNames.join(', ')}]`);
    });
    
    // Check if the expected players exist in the database
    console.log(`\n🔍 Checking if expected players exist in database:`);
    const expectedPlayers = {
      'Harshal Knights': ['Jay', 'Amaan', 'Sujit', 'Ramchandra', 'Harshal', 'Ismail', 'Punit', 'Tausif', 'Hritik', 'Yash', 'sagar', 'Dhruv'],
      'Prashant Super Kings': ['Ashish', 'nitin s', 'ravindra', 'Prashant', 'Siddharth', 'amit', 'Pratik', 'mahesh', 'Hricha', 'Chirag', 'pranali', 'rohit']
    };
    
    for (const [teamName, playerNames] of Object.entries(expectedPlayers)) {
      console.log(`\n  Expected for ${teamName}:`);
      for (const playerName of playerNames) {
        const player = await prisma.player.findFirst({
          where: { name: { equals: playerName, mode: 'insensitive' } }
        });
        if (player) {
          console.log(`    ✅ ${playerName} exists (ID: ${player.id})`);
        } else {
          console.log(`    ❌ ${playerName} NOT FOUND in database`);
        }
      }
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

analyzeTournamentData();