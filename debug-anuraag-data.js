const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugAnuraagData() {
  try {
    console.log('🔍 Debugging Anuraag\'s data...');
    
    // Find Anuraag in database
    const anuraagPlayers = await prisma.player.findMany({
      where: {
        name: {
          contains: 'nuraag'
        }
      }
    });
    
    console.log(`📊 Found ${anuraagPlayers.length} Anuraag players in database:`);
    anuraagPlayers.forEach(player => {
      console.log(`   ID ${player.id}: ${player.name} (Rating: ${player.rating})`);
    });
    
    // Check what's in match data for Anuraag
    const matches = await prisma.tournamentMatch.findMany({
      where: { 
        matchData: { not: null },
        status: 'finished'
      },
      take: 5
    });
    
    console.log(`\n🔍 Checking match data for Anuraag-like names...`);
    
    const anuraagMatchData = [];
    
    for (const match of matches) {
      const matchData = match.matchData;
      
      if (matchData.teams) {
        for (const team of matchData.teams) {
          if (team.players) {
            for (const player of team.players) {
              if (player.name && player.name.toLowerCase().includes('nuraag')) {
                anuraagMatchData.push({
                  matchId: match.id,
                  teamName: team.name,
                  playerId: player.id,
                  playerName: player.name,
                  batting: player.batting,
                  bowling: player.bowling
                });
              }
            }
          }
        }
      }
    }
    
    console.log(`📊 Found ${anuraagMatchData.length} Anuraag entries in match data:`);
    anuraagMatchData.forEach(entry => {
      console.log(`   Match: ${entry.matchId}`);
      console.log(`   Team: ${entry.teamName}`);
      console.log(`   Player ID: ${entry.playerId}, Name: "${entry.playerName}"`);
      console.log(`   Batting: ${JSON.stringify(entry.batting)}`);
      console.log(`   Bowling: ${JSON.stringify(entry.bowling)}`);
      console.log('');
    });
    
    // Check current PlayerStats for Anuraag
    if (anuraagPlayers.length > 0) {
      const anuraagId = anuraagPlayers[0].id;
      
      const playerStats = await prisma.playerStats.findMany({
        where: { playerId: anuraagId },
        include: {
          team: { select: { name: true } },
          tournament: { select: { name: true } }
        },
        take: 5
      });
      
      console.log(`📊 Current PlayerStats for ${anuraagPlayers[0].name} (ID: ${anuraagId}):`);
      playerStats.forEach(stat => {
        console.log(`   ${stat.tournament?.name || 'Unknown'} - ${stat.team?.name || 'Unknown'}`);
        console.log(`   Runs: ${stat.runs}, Balls: ${stat.ballsFaced}, Wickets: ${stat.wickets}`);
      });
      
      // Check career history
      const careerHistory = await prisma.playerCareerHistory.findMany({
        where: { playerId: anuraagId },
        include: {
          tournament: { select: { name: true } },
          team: { select: { name: true } }
        }
      });
      
      console.log(`\n📊 Career History for ${anuraagPlayers[0].name}:`);
      careerHistory.forEach(history => {
        console.log(`   ${history.tournament.name} - ${history.team.name}`);
        console.log(`   Matches: ${history.matchesPlayed}, Runs: ${history.runs}, Wickets: ${history.wickets}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugAnuraagData();