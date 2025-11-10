const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Default players list (same as in the app)
const DEFAULT_PLAYERS = [
  { id: 1, name: "Prashant" },
  { id: 2, name: "Ashish" },
  { id: 3, name: "Sonal J" },
  { id: 4, name: "Vicky" },
  { id: 5, name: "Jay" },
  { id: 6, name: "Amaan" },
  { id: 7, name: "Anish" },
  { id: 8, name: "Sajeesh" },
  { id: 9, name: "Rohan" },
  { id: 10, name: "Vivek" },
  { id: 11, name: "Sujit" },
  { id: 12, name: "Kunal" },
  { id: 13, name: "Kashmira" },
  { id: 14, name: "Ismail" },
  { id: 15, name: "Anuraag" },
  { id: 16, name: "Divyesh" },
  { id: 17, name: "Ruzda" },
  { id: 18, name: "Harshal" },
  { id: 19, name: "Riyaz" },
  { id: 20, name: "Suyog" },
  { id: 21, name: "Sandesh" },
  { id: 22, name: "Roshan" },
  { id: 23, name: "Siddhu" },
  { id: 24, name: "Vipul" },
  { id: 25, name: "Yash" },
  { id: 26, name: "IT Prathamesh" },
  { id: 27, name: "Rupesh" },
  { id: 28, name: "Manoj" },
  { id: 29, name: "Mitesh" },
  { id: 30, name: "Pratik" },
  { id: 31, name: "Prathamesh D" },
  { id: 32, name: "Sani" },
  { id: 33, name: "Aasif" },
  { id: 34, name: "Ashok" },
  { id: 35, name: "Sushant" },
  { id: 36, name: "Venu" },
  { id: 37, name: "Ishant" },
  { id: 38, name: "Vishal M" },
  { id: 39, name: "Saurabh" },
  { id: 40, name: "Akshata" },
  { id: 41, name: "Yogesh" },
  { id: 42, name: "aby thomas" },
  { id: 43, name: "nitin s" },
  { id: 44, name: "imran k" },
  { id: 45, name: "amit" },
  { id: 46, name: "apeksha" },
  { id: 47, name: "pranali" },
  { id: 48, name: "mayuresh" },
  { id: 49, name: "mahesh" },
  { id: 50, name: "sachin" }
];

async function repairTournamentData() {
  try {
    console.log('🔧 Starting tournament data repair...');
    
    // Get all tournaments
    const tournaments = await prisma.tournament.findMany({
      include: {
        teams: true,
        matches: true
      }
    });
    
    console.log(`📊 Found ${tournaments.length} tournaments to check`);
    
    for (const tournament of tournaments) {
      console.log(`\n🏆 Processing tournament: ${tournament.name}`);
      
      // Parse tournament data
      const tournamentData = JSON.parse(tournament.data);
      let needsUpdate = false;
      
      // Check each team
      for (let i = 0; i < tournamentData.teams.length; i++) {
        const team = tournamentData.teams[i];
        console.log(`  👥 Team: ${team.name} - Current players: ${team.players?.length || 0}`);
        
        // If team has fewer than 11 players, fix it
        if (!team.players || team.players.length < 11) {
          console.log(`    ⚠️  Team ${team.name} needs repair (${team.players?.length || 0}/11 players)`);
          
          // Get existing valid players
          const existingPlayers = team.players || [];
          const validPlayers = existingPlayers.filter(playerId => 
            DEFAULT_PLAYERS.find(p => p.id === playerId)
          );
          
          // Add default players to reach 11
          const usedPlayerIds = new Set(validPlayers);
          const availableDefaults = DEFAULT_PLAYERS.filter(p => !usedPlayerIds.has(p.id));
          
          while (validPlayers.length < 11 && availableDefaults.length > 0) {
            const playerToAdd = availableDefaults.shift();
            validPlayers.push(playerToAdd.id);
            console.log(`    ✅ Added ${playerToAdd.name} (ID: ${playerToAdd.id})`);
          }
          
          // Update team data
          tournamentData.teams[i].players = validPlayers;
          
          // Set captain and retained player if not set
          if (!team.captain) {
            tournamentData.teams[i].captain = validPlayers[0];
          }
          if (!team.retainedPlayer) {
            tournamentData.teams[i].retainedPlayer = validPlayers[1];
          }
          
          needsUpdate = true;
          console.log(`    ✅ Team ${team.name} repaired: ${validPlayers.length}/11 players`);
        } else {
          console.log(`    ✅ Team ${team.name} is OK: ${team.players.length}/11 players`);
        }
      }
      
      // Update tournament in database if needed
      if (needsUpdate) {
        await prisma.tournament.update({
          where: { id: tournament.id },
          data: {
            data: JSON.stringify(tournamentData)
          }
        });
        console.log(`  💾 Updated tournament: ${tournament.name}`);
      } else {
        console.log(`  ✅ Tournament ${tournament.name} was already OK`);
      }
    }
    
    console.log('\n🎉 Tournament data repair completed successfully!');
    
  } catch (error) {
    console.error('❌ Error repairing tournament data:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the repair
repairTournamentData();