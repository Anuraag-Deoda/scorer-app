const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugPlayerIds() {
  try {
    console.log('🔍 Debugging player ID matching...');
    
    // Get a sample match
    const match = await prisma.tournamentMatch.findFirst({
      where: { 
        matchData: { not: null },
        status: 'finished'
      }
    });
    
    const matchData = match.matchData;
    
    // Get player IDs from match data
    const matchPlayerIds = new Set();
    if (matchData.teams) {
      matchData.teams.forEach(team => {
        if (team.players) {
          team.players.forEach(player => {
            matchPlayerIds.add(player.id);
          });
        }
      });
    }
    
    console.log(`📊 Player IDs in match data: ${Array.from(matchPlayerIds).slice(0, 10).join(', ')}... (${matchPlayerIds.size} total)`);
    
    // Get player IDs from database
    const dbPlayers = await prisma.player.findMany({
      select: { id: true, name: true },
      take: 10
    });
    
    console.log(`📊 Player IDs in database:`);
    dbPlayers.forEach(player => {
      console.log(`   ${player.id}: ${player.name}`);
    });
    
    // Check for matches
    const matchingIds = [];
    const nonMatchingIds = [];
    
    for (const matchId of matchPlayerIds) {
      const dbPlayer = await prisma.player.findUnique({
        where: { id: matchId }
      });
      
      if (dbPlayer) {
        matchingIds.push({ matchId, dbName: dbPlayer.name });
      } else {
        nonMatchingIds.push(matchId);
      }
    }
    
    console.log(`\n✅ Matching player IDs: ${matchingIds.length}`);
    matchingIds.slice(0, 5).forEach(match => {
      console.log(`   ${match.matchId}: ${match.dbName}`);
    });
    
    console.log(`\n❌ Non-matching player IDs: ${nonMatchingIds.length}`);
    console.log(`   ${nonMatchingIds.slice(0, 10).join(', ')}`);
    
    // Also check team IDs
    const matchTeamIds = new Set();
    if (matchData.teams) {
      matchData.teams.forEach(team => {
        matchTeamIds.add(team.id);
      });
    }
    
    console.log(`\n📊 Team IDs in match data: ${Array.from(matchTeamIds).join(', ')}`);
    
    const dbTeams = await prisma.team.findMany({
      select: { id: true, name: true },
      take: 10
    });
    
    console.log(`📊 Team IDs in database:`);
    dbTeams.forEach(team => {
      console.log(`   ${team.id}: ${team.name}`);
    });
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugPlayerIds();