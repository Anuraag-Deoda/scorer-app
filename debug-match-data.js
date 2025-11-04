const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function debugMatchData() {
  try {
    console.log('🔍 Debugging match data structure...');
    
    // Get a sample match with data
    const sampleMatch = await prisma.tournamentMatch.findFirst({
      where: { 
        matchData: { not: null }
      },
      include: {
        tournament: { select: { name: true } }
      }
    });
    
    if (!sampleMatch) {
      console.log('❌ No matches with data found');
      return;
    }
    
    console.log(`📊 Sample match from tournament: ${sampleMatch.tournament.name}`);
    console.log(`📊 Match ID: ${sampleMatch.id}`);
    
    const matchData = sampleMatch.matchData;
    console.log('\n🔍 Match data structure:');
    console.log('Keys:', Object.keys(matchData));
    
    if (matchData.teams) {
      console.log('\n👥 Teams structure:');
      console.log('Teams count:', matchData.teams.length);
      
      if (matchData.teams[0]) {
        console.log('First team keys:', Object.keys(matchData.teams[0]));
        
        if (matchData.teams[0].players) {
          console.log('Players count:', matchData.teams[0].players.length);
          if (matchData.teams[0].players[0]) {
            console.log('First player keys:', Object.keys(matchData.teams[0].players[0]));
            console.log('First player sample:', JSON.stringify(matchData.teams[0].players[0], null, 2));
          }
        }
      }
    }
    
    if (matchData.innings) {
      console.log('\n🏏 Innings structure:');
      console.log('Innings count:', matchData.innings.length);
      
      if (matchData.innings[0]) {
        console.log('First innings keys:', Object.keys(matchData.innings[0]));
        
        if (matchData.innings[0].timeline) {
          console.log('Timeline balls count:', matchData.innings[0].timeline.length);
          if (matchData.innings[0].timeline[0]) {
            console.log('First ball keys:', Object.keys(matchData.innings[0].timeline[0]));
            console.log('First ball sample:', JSON.stringify(matchData.innings[0].timeline[0], null, 2));
          }
        }
      }
    }
    
    // Show full structure (limited)
    console.log('\n📋 Full match data sample (first 500 chars):');
    console.log(JSON.stringify(matchData, null, 2).substring(0, 500) + '...');
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

debugMatchData();