const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkCareerSystem() {
  try {
    console.log('🏏 Checking the complete career system...');
    
    // Get Anuraag's complete career data
    const anuraag = await prisma.player.findFirst({ where: { name: 'Anuraag' } });
    
    if (!anuraag) {
      console.log('❌ Anuraag not found');
      return;
    }
    
    console.log(`👤 ${anuraag.name} (ID: ${anuraag.id}, Rating: ${anuraag.rating})`);
    
    // Get career history
    const careerHistory = await prisma.playerCareerHistory.findMany({
      where: { playerId: anuraag.id },
      include: {
        tournament: { select: { name: true, createdDate: true } },
        team: { select: { name: true } }
      },
      orderBy: { joinedDate: 'asc' }
    });
    
    console.log(`\n📊 Career History (${careerHistory.length} tournament-team combinations):`);
    careerHistory.forEach((history, index) => {
      console.log(`\n${index + 1}. ${history.tournament.name} - ${history.team.name}`);
      console.log(`   📅 Joined: ${history.joinedDate.toDateString()}`);
      console.log(`   🏏 Performance: ${history.matchesPlayed} matches, ${history.runs} runs, ${history.wickets} wickets`);
      console.log(`   📈 Strike Rate: ${history.strikeRate?.toFixed(1) || 'N/A'}, Economy: ${history.economyRate?.toFixed(2) || 'N/A'}`);
      if (history.manOfMatchAwards > 0) {
        console.log(`   🏆 Man of Match Awards: ${history.manOfMatchAwards}`);
      }
    });
    
    // Get transfer history
    const transfers = await prisma.playerTransfer.findMany({
      where: { playerId: anuraag.id },
      include: {
        fromTeam: { select: { name: true } },
        toTeam: { select: { name: true } },
        tournament: { select: { name: true } }
      },
      orderBy: { transferDate: 'asc' }
    });
    
    console.log(`\n🔄 Transfer History (${transfers.length} transfers):`);
    transfers.forEach((transfer, index) => {
      const from = transfer.fromTeam?.name || 'New Player';
      const to = transfer.toTeam.name;
      const tournament = transfer.tournament?.name || 'Unknown';
      console.log(`${index + 1}. ${from} → ${to}`);
      console.log(`   🏆 Tournament: ${tournament}`);
      console.log(`   📅 Date: ${transfer.transferDate.toDateString()}`);
      console.log(`   📝 Type: ${transfer.transferType}`);
      if (transfer.reason) {
        console.log(`   💬 Reason: ${transfer.reason}`);
      }
    });
    
    // Summary stats
    const totalRuns = careerHistory.reduce((sum, h) => sum + h.runs, 0);
    const totalWickets = careerHistory.reduce((sum, h) => sum + h.wickets, 0);
    const totalMatches = careerHistory.reduce((sum, h) => sum + h.matchesPlayed, 0);
    const totalMoM = careerHistory.reduce((sum, h) => sum + h.manOfMatchAwards, 0);
    
    console.log(`\n📊 Career Summary:`);
    console.log(`   🏏 Total Matches: ${totalMatches}`);
    console.log(`   🏃 Total Runs: ${totalRuns}`);
    console.log(`   🎯 Total Wickets: ${totalWickets}`);
    console.log(`   🏆 Man of Match Awards: ${totalMoM}`);
    console.log(`   📈 Overall Strike Rate: ${totalMatches > 0 ? (totalRuns / totalMatches * 100 / 20).toFixed(1) : 'N/A'}`);
    console.log(`   🎯 Teams Played For: ${new Set(careerHistory.map(h => h.team.name)).size}`);
    console.log(`   🏆 Tournaments Played: ${careerHistory.length}`);
    
    // Show a few other players for comparison
    console.log(`\n👥 Other Players with Multiple Teams:`);
    
    const playersWithMultipleTeams = await prisma.playerCareerHistory.groupBy({
      by: ['playerId'],
      _count: { teamId: true },
      having: { teamId: { _count: { gt: 1 } } },
      take: 5
    });
    
    for (const playerGroup of playersWithMultipleTeams) {
      const player = await prisma.player.findUnique({ where: { id: playerGroup.playerId } });
      const playerHistory = await prisma.playerCareerHistory.findMany({
        where: { playerId: playerGroup.playerId },
        include: {
          tournament: { select: { name: true } },
          team: { select: { name: true } }
        }
      });
      
      const teams = [...new Set(playerHistory.map(h => h.team.name))];
      console.log(`   ${player?.name}: ${teams.join(' → ')}`);
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkCareerSystem();