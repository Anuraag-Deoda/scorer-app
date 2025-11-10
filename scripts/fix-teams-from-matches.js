const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixTeamsFromMatches() {
  try {
    console.log('🔧 Fixing team rosters from completed match data...');
    
    // Get the tournament with matches
    const tournament = await prisma.tournament.findFirst({
      where: { name: 'MITR Phase 6' },
      include: {
        teams: {
          include: {
            team: true,
            players: true
          }
        },
        matches: true
      }
    });
    
    if (!tournament) {
      console.log('❌ Tournament not found');
      return;
    }
    
    console.log(`🏆 Processing tournament: ${tournament.name}`);
    console.log(`📊 Found ${tournament.matches.length} matches`);
    
    // Extract team rosters from completed matches
    const teamRosters = new Map(); // teamName -> Set of players
    
    const completedMatches = tournament.matches.filter(m => 
      m.status === 'finished' && m.matchData
    );
    
    console.log(`📊 Found ${completedMatches.length} completed matches`);
    
    for (const match of completedMatches) {
      try {
        const matchData = typeof match.matchData === 'string' 
          ? JSON.parse(match.matchData) 
          : match.matchData;
        
        if (matchData && matchData.innings) {
          matchData.innings.forEach(innings => {
            const teamName = innings.battingTeam.name;
            
            if (!teamRosters.has(teamName)) {
              teamRosters.set(teamName, new Set());
            }
            
            const roster = teamRosters.get(teamName);
            
            // Add all players from this innings (Set will automatically handle duplicates by ID)
            innings.battingTeam.players.forEach(player => {
              roster.add(JSON.stringify({
                id: player.id,
                name: player.name
              }));
            });
          });
        }
      } catch (error) {
        console.log(`⚠️  Error processing match ${match.id}: ${error.message}`);
      }
    }
    
    console.log(`\n📊 Extracted rosters for ${teamRosters.size} teams:`);
    
    // Show extracted rosters
    for (const [teamName, playerSet] of teamRosters.entries()) {
      const players = Array.from(playerSet).map(p => JSON.parse(p));
      console.log(`\n👥 ${teamName}: ${players.length} players`);
      players.forEach((player, index) => {
        console.log(`  ${index + 1}. ${player.name} (ID: ${player.id})`);
      });
    }
    
    // Now update the database with correct rosters
    console.log(`\n🔧 Updating database with correct rosters...`);
    
    for (const [teamName, playerSet] of teamRosters.entries()) {
      const allPlayers = Array.from(playerSet).map(p => JSON.parse(p));
      
      // Remove duplicates by ID (keep first occurrence)
      const uniquePlayers = [];
      const seenIds = new Set();
      for (const player of allPlayers) {
        if (!seenIds.has(player.id)) {
          uniquePlayers.push(player);
          seenIds.add(player.id);
        }
      }
      
      console.log(`\n🔄 ${teamName}: ${allPlayers.length} total -> ${uniquePlayers.length} unique players`);
      
      // Find the tournament team
      const tournamentTeam = tournament.teams.find(tt => tt.team.name === teamName);
      if (!tournamentTeam) {
        console.log(`⚠️  Tournament team not found: ${teamName}`);
        continue;
      }
      
      console.log(`🔄 Updating ${teamName}...`);
      
      // Clear existing players
      await prisma.tournamentTeamPlayer.deleteMany({
        where: { tournamentTeamId: tournamentTeam.id }
      });
      console.log(`  🗑️  Cleared existing players`);
      
      // Ensure all players exist in the database
      for (const player of uniquePlayers) {
        let dbPlayer = await prisma.player.findUnique({
          where: { id: player.id }
        });
        
        if (!dbPlayer) {
          // Create the player if it doesn't exist
          dbPlayer = await prisma.player.create({
            data: {
              id: player.id,
              name: player.name,
              rating: 75
            }
          });
          console.log(`  ➕ Created player: ${player.name} (ID: ${player.id})`);
        }
        
        // Add player to tournament team
        await prisma.tournamentTeamPlayer.create({
          data: {
            tournamentTeamId: tournamentTeam.id,
            playerId: player.id
          }
        });
      }
      
      console.log(`  ✅ Added ${uniquePlayers.length} players to ${teamName}`);
    }
    
    console.log('\n🎉 Team rosters fixed from match data!');
    console.log('Now all teams should have their correct players for starting new matches.');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixTeamsFromMatches();