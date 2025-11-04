const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function checkAnuraagRealData() {
  try {
    console.log('🔍 Checking Anuraag\'s REAL data vs what migration created...');
    
    // Find Anuraag in database
    const anuraag = await prisma.player.findFirst({
      where: { name: 'Anuraag' }
    });
    
    if (!anuraag) {
      console.log('❌ Anuraag not found in database');
      return;
    }
    
    console.log(`📊 Anuraag in DB: ID ${anuraag.id}, Rating ${anuraag.rating}`);
    
    // Check what the migration created for Anuraag
    const migratedStats = await prisma.playerStats.findMany({
      where: { playerId: anuraag.id },
      include: {
        team: { select: { name: true } },
        tournament: { select: { name: true } }
      }
    });
    
    console.log(`\n📊 Migration created ${migratedStats.length} stats records for Anuraag:`);
    
    let totalRuns = 0, totalWickets = 0, totalBalls = 0;
    const teamCounts = {};
    
    migratedStats.forEach(stat => {
      console.log(`   ${stat.tournament?.name} - ${stat.team?.name}: ${stat.runs}R/${stat.ballsFaced}B, ${stat.wickets}W`);
      totalRuns += stat.runs;
      totalWickets += stat.wickets;
      totalBalls += stat.ballsFaced;
      
      const teamName = stat.team?.name || 'Unknown';
      teamCounts[teamName] = (teamCounts[teamName] || 0) + 1;
    });
    
    console.log(`\n📊 Migration totals for Anuraag:`);
    console.log(`   Total Runs: ${totalRuns}`);
    console.log(`   Total Wickets: ${totalWickets}`);
    console.log(`   Total Balls: ${totalBalls}`);
    console.log(`   Strike Rate: ${totalBalls > 0 ? (totalRuns / totalBalls * 100).toFixed(1) : 0}`);
    
    console.log(`\n📊 Teams Anuraag played for (according to migration):`);
    Object.entries(teamCounts).forEach(([team, count]) => {
      console.log(`   ${team}: ${count} matches`);
    });
    
    console.log(`\n🎯 You said Anuraag's REAL stats should be:`);
    console.log(`   Runs: 1219`);
    console.log(`   Balls Faced: 1994`);
    console.log(`   4s: 142`);
    console.log(`   6s: 50`);
    console.log(`   Wickets: 13`);
    console.log(`   Balls Bowled: 11`);
    console.log(`   Strike Rate: 186.0`);
    console.log(`   Economy: 8.20`);
    
    console.log(`\n❌ MISMATCH DETECTED:`);
    console.log(`   Migration Runs: ${totalRuns} vs Real: 1219`);
    console.log(`   Migration Balls: ${totalBalls} vs Real: 1994`);
    console.log(`   Migration Wickets: ${totalWickets} vs Real: 13`);
    
    // Now let's check what's in the match data for "Anuraag Challengers" team
    console.log(`\n🔍 Checking matches for "Anuraag Challengers" team...`);
    
    const matches = await prisma.tournamentMatch.findMany({
      where: { 
        matchData: { not: null },
        status: 'finished'
      },
      take: 10
    });
    
    let anuraagChallengerMatches = 0;
    let anuraagPlayerInMatches = 0;
    
    for (const match of matches) {
      const matchData = match.matchData;
      
      if (matchData.teams) {
        // Check if "Anuraag Challengers" is in this match
        const anuraagTeam = matchData.teams.find(team => 
          team.name && team.name.includes('Anuraag')
        );
        
        if (anuraagTeam) {
          anuraagChallengerMatches++;
          console.log(`\n   Match: ${match.id}`);
          console.log(`   Team: ${anuraagTeam.name}`);
          
          // Find Anuraag player in this team
          const anuraagPlayer = anuraagTeam.players?.find(player => 
            player.name && player.name.includes('nuraag')
          );
          
          if (anuraagPlayer) {
            anuraagPlayerInMatches++;
            console.log(`   Found Anuraag: ID ${anuraagPlayer.id}, Name "${anuraagPlayer.name}"`);
            
            // Check if this match has timeline data with Anuraag's performance
            if (matchData.innings) {
              let matchRuns = 0, matchBalls = 0, matchWickets = 0;
              
              matchData.innings.forEach(innings => {
                if (innings.timeline) {
                  innings.timeline.forEach(ball => {
                    if (ball.batsmanId === anuraagPlayer.id) {
                      if (ball.event === 'run') {
                        matchRuns += ball.runs || 0;
                        matchBalls += 1;
                      }
                    }
                    if (ball.bowlerId === anuraagPlayer.id) {
                      if (ball.isWicket) matchWickets += 1;
                    }
                  });
                }
              });
              
              if (matchRuns > 0 || matchWickets > 0 || matchBalls > 0) {
                console.log(`   Performance: ${matchRuns}R/${matchBalls}B, ${matchWickets}W`);
              }
            }
          }
        }
      }
    }
    
    console.log(`\n📊 Summary:`);
    console.log(`   Anuraag Challengers matches found: ${anuraagChallengerMatches}`);
    console.log(`   Matches with Anuraag player: ${anuraagPlayerInMatches}`);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

checkAnuraagRealData();