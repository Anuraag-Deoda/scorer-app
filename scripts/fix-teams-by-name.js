const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function fixTeamsByName() {
  try {
    console.log('🔧 Fixing team rosters by mapping player names...');
    
    // Get all existing players from database
    const allPlayers = await prisma.player.findMany();
    const playerNameMap = new Map();
    allPlayers.forEach(player => {
      playerNameMap.set(player.name.toLowerCase(), player);
    });
    
    console.log(`📊 Found ${allPlayers.length} existing players in database`);
    
    // Get the tournament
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
    
    // Extract team rosters from completed matches (by player name)
    const teamRosters = new Map(); // teamName -> Set of player names
    
    const completedMatches = tournament.matches.filter(m => 
      m.status === 'finished' && m.matchData
    );
    
    console.log(`📊 Processing ${completedMatches.length} completed matches`);
    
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
            
            // Add player names (not IDs)
            innings.battingTeam.players.forEach(player => {
              roster.add(player.name);
            });
          });
        }
      } catch (error) {
        console.log(`⚠️  Error processing match: ${error.message}`);
      }
    }
    
    console.log(`\n📊 Extracted rosters for ${teamRosters.size} teams:`);
    
    // Show extracted rosters and map to database players
    for (const [teamName, playerNames] of teamRosters.entries()) {
      const playerNamesArray = Array.from(playerNames);
      console.log(`\n👥 ${teamName}: ${playerNamesArray.length} players`);
      
      const mappedPlayers = [];
      const unmappedPlayers = [];
      
      playerNamesArray.forEach(playerName => {
        const dbPlayer = playerNameMap.get(playerName.toLowerCase());
        if (dbPlayer) {
          mappedPlayers.push(dbPlayer);
          console.log(`  ✅ ${playerName} -> DB ID: ${dbPlayer.id}`);
        } else {
          unmappedPlayers.push(playerName);
          console.log(`  ❌ ${playerName} -> NOT FOUND in database`);
        }
      });
      
      if (unmappedPlayers.length > 0) {
        console.log(`  ⚠️  ${unmappedPlayers.length} players not found in database`);
      }
      
      // Update database only if we have enough mapped players
      if (mappedPlayers.length >= 11) {
        const tournamentTeam = tournament.teams.find(tt => tt.team.name === teamName);
        if (tournamentTeam) {
          console.log(`\n🔄 Updating ${teamName} with ${mappedPlayers.length} players...`);
          
          // Clear existing players
          await prisma.tournamentTeamPlayer.deleteMany({
            where: { tournamentTeamId: tournamentTeam.id }
          });
          
          // Add mapped players
          for (const player of mappedPlayers) {
            await prisma.tournamentTeamPlayer.create({
              data: {
                tournamentTeamId: tournamentTeam.id,
                playerId: player.id
              }
            });
          }
          
          console.log(`  ✅ Updated ${teamName} with ${mappedPlayers.length} existing players`);
        }
      } else {
        console.log(`  ⚠️  Skipping ${teamName} - only ${mappedPlayers.length} players found (need 11+)`);
      }
    }
    
    console.log('\n🎉 Team rosters fixed using existing players only!');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

fixTeamsByName();