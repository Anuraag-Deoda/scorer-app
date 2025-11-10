const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixMissingPlayers() {
  try {
    console.log('🔧 Fixing missing players in tournaments...');
    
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
    
    // Get all existing players
    const existingPlayers = await prisma.player.findMany();
    const playerMap = new Map(existingPlayers.map(p => [p.name.toLowerCase(), p]));
    
    console.log(`📊 Found ${existingPlayers.length} existing players in database`);
    
    // List of player names that should exist (from your tournament data)
    const requiredPlayerNames = [
      'Jay', 'Amaan', 'Sujit', 'Ramchandra', 'Harshal', 'Ismail', 'Punit', 'Tausif', 'Hritik', 'Yash', 'sagar', 'Dhruv', 'Dattaram', 'Anurag S',
      'Ashish', 'nitin s', 'ravindra', 'Prashant', 'Siddharth', 'amit', 'Pratik', 'mahesh', 'Hricha', 'Chirag', 'pranali', 'rohit', 'Prajakta', 'Akash',
      'Vicky', 'Anuraag', 'Prasunn', 'Vivek', 'Siddhu', 'Manoj', 'Divyesh', 'Bhavesh', 'Vishal M', 'Tushar', 'aby thomas', 'Aishwarya', 'Dinesh', 'Abhishek',
      'Samyak', 'Anish', 'Ruzda', 'Rupesh', 'Mitesh', 'Akshata', 'apeksha', 'Sandesh', 'Ashwini C', 'Riyaz', 'Ameya', 'Amit K', 'Anam',
      'Rohan', 'Yogesh', 'Roshan', 'Omkar', 'Rajbhushan', 'mayuresh', 'Rupam M', 'rohit d', 'rahul b', 'Kashmira', 'Ishant', 'Atish', 'Aruna',
      'Sonal J', 'Vipul', 'Sajeesh', 'Prathamesh D', 'Sani', 'Akanksha', 'Priyanka', 'Rajesh', 'Rahul A', 'imran k', 'Venu', 'Divyesh L', 'Charul',
      'Ashok', 'Aasif', 'Suyog', 'Kunal', 'Sonal Sheth', 'Saurabh', 'IT Prathamesh', 'Sushant', 'shivam', 'Wasique Shaikh', 'Ravi', 'Ashwini S', 'Bharat'
    ];
    
    console.log(`📊 Need to ensure ${requiredPlayerNames.length} players exist`);
    
    // Create missing players
    let createdCount = 0;
    for (const playerName of requiredPlayerNames) {
      const normalizedName = playerName.toLowerCase();
      if (!playerMap.has(normalizedName)) {
        try {
          const newPlayer = await prisma.player.create({
            data: {
              name: playerName,
              rating: 75, // Default rating
              role: 'all-rounder', // Default role
            }
          });
          
          playerMap.set(normalizedName, newPlayer);
          createdCount++;
          console.log(`✅ Created player: ${playerName} (ID: ${newPlayer.id})`);
        } catch (error) {
          console.log(`❌ Failed to create player ${playerName}: ${error.message}`);
        }
      }
    }
    
    console.log(`\n✅ Created ${createdCount} new players`);
    
    // Now fix tournament teams that have missing players
    for (const tournament of tournaments) {
      console.log(`\n🏆 Checking tournament: ${tournament.name}`);
      
      for (const tournamentTeam of tournament.teams) {
        const currentPlayerCount = tournamentTeam.players.length;
        console.log(`  👥 Team: ${tournamentTeam.team.name} - ${currentPlayerCount} players`);
        
        if (currentPlayerCount < 11) {
          console.log(`    ⚠️  Need at least ${11 - currentPlayerCount} more players (minimum 11 for matches)`);
          
          // Get existing player IDs for this team
          const existingPlayerIds = new Set(tournamentTeam.players.map(p => p.playerId));
          
          // Find available players that aren't already in this team
          const availablePlayers = existingPlayers.filter(p => !existingPlayerIds.has(p.id));
          
          // Add players to reach at least 11 (but could be more if team originally had more)
          const minPlayersNeeded = 11 - currentPlayerCount;
          const playersToAdd = availablePlayers.slice(0, minPlayersNeeded);
          
          for (const player of playersToAdd) {
            try {
              await prisma.tournamentTeamPlayer.create({
                data: {
                  tournamentTeamId: tournamentTeam.id,
                  playerId: player.id
                }
              });
              
              console.log(`    ✅ Added ${player.name} (ID: ${player.id})`);
            } catch (error) {
              console.log(`    ❌ Failed to add ${player.name}: ${error.message}`);
            }
          }
        } else if (currentPlayerCount > 15) {
          console.log(`    ⚠️  Team has ${currentPlayerCount} players (max recommended: 15)`);
        } else {
          console.log(`    ✅ Team has ${currentPlayerCount} players (good squad size)`);
        }
      }
    }
    
    console.log('\n🎉 Player fixing completed!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixMissingPlayers();