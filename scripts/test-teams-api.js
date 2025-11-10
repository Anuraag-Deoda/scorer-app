const { prisma } = require('../src/lib/prisma.ts');

async function testTeamsAPI() {
  try {
    console.log('Testing teams API...');
    
    // Test the getAllTeamsWithStats function
    const teams = await prisma.team.findMany({
      include: {
        teamHistory: true,
        tournamentTeams: {
          include: {
            tournament: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    console.log(`Found ${teams.length} teams:`);
    
    teams.forEach(team => {
      console.log(`- ${team.name} (ID: ${team.id})`);
      console.log(`  Tournaments: ${team.tournamentTeams?.length || 0}`);
      console.log(`  Total Matches: ${team.teamHistory?.totalMatches || 0}`);
      console.log(`  Win %: ${team.teamHistory?.winPercentage || 0}%`);
      console.log('');
    });

  } catch (error) {
    console.error('Error testing teams API:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testTeamsAPI();