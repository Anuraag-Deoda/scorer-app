const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function populateCapAchievements() {
  try {
    console.log('🏆 Starting Orange Cap and Purple Cap achievements population...\n');

    // Get all tournaments
    const tournaments = await prisma.tournament.findMany({
      include: {
        playerStats: {
          include: {
            player: true
          }
        },
        achievements: {
          where: {
            type: { in: ['orange-cap', 'purple-cap'] }
          }
        }
      }
    });

    console.log(`Found ${tournaments.length} tournaments to process\n`);

    let createdCount = 0;
    let skippedCount = 0;

    for (const tournament of tournaments) {
      console.log(`Processing: ${tournament.name}`);
      
      if (tournament.playerStats.length === 0) {
        console.log(`⚠️  No player stats found for ${tournament.name}. Skipping...\n`);
        continue;
      }

      // Calculate Orange Cap (Most Runs)
      const playerRunsMap = new Map();
      tournament.playerStats.forEach(stat => {
        const playerId = stat.playerId;
        const currentRuns = playerRunsMap.get(playerId) || 0;
        playerRunsMap.set(playerId, currentRuns + (stat.runs || 0));
      });

      // Find player with most runs
      let orangeCapWinner = null;
      let maxRuns = 0;
      for (const [playerId, runs] of playerRunsMap.entries()) {
        if (runs > maxRuns) {
          maxRuns = runs;
          orangeCapWinner = tournament.playerStats.find(stat => stat.playerId === playerId)?.player;
        }
      }

      // Calculate Purple Cap (Most Wickets)
      const playerWicketsMap = new Map();
      tournament.playerStats.forEach(stat => {
        const playerId = stat.playerId;
        const currentWickets = playerWicketsMap.get(playerId) || 0;
        playerWicketsMap.set(playerId, currentWickets + (stat.wickets || 0));
      });

      // Find player with most wickets
      let purpleCapWinner = null;
      let maxWickets = 0;
      for (const [playerId, wickets] of playerWicketsMap.entries()) {
        if (wickets > maxWickets) {
          maxWickets = wickets;
          purpleCapWinner = tournament.playerStats.find(stat => stat.playerId === playerId)?.player;
        }
      }

      console.log(`Orange Cap: ${orangeCapWinner?.name || 'None'} (${maxRuns} runs)`);
      console.log(`Purple Cap: ${purpleCapWinner?.name || 'None'} (${maxWickets} wickets)`);

      // Create Orange Cap achievement
      if (orangeCapWinner && maxRuns > 0) {
        const existingOrangeCap = tournament.achievements.find(
          achievement => achievement.type === 'orange-cap' && achievement.playerId === orangeCapWinner.id
        );

        if (!existingOrangeCap) {
          try {
            await prisma.playerAchievement.create({
              data: {
                playerId: orangeCapWinner.id,
                tournamentId: tournament.id,
                type: 'orange-cap',
                title: `Orange Cap - ${tournament.name}`,
                description: `Leading run scorer in ${tournament.name} with ${maxRuns} runs`,
                value: maxRuns,
                category: 'batting',
                isMilestone: true,
                date: tournament.endDate || tournament.createdDate,
              }
            });
            console.log(`🧡 Created Orange Cap achievement for ${orangeCapWinner.name}`);
            createdCount++;
          } catch (error) {
            console.log(`❌ Error creating Orange Cap for ${orangeCapWinner.name}: ${error.message}`);
            skippedCount++;
          }
        } else {
          console.log(`✅ Orange Cap achievement already exists for ${orangeCapWinner.name}`);
          skippedCount++;
        }
      }

      // Create Purple Cap achievement
      if (purpleCapWinner && maxWickets > 0) {
        const existingPurpleCap = tournament.achievements.find(
          achievement => achievement.type === 'purple-cap' && achievement.playerId === purpleCapWinner.id
        );

        if (!existingPurpleCap) {
          try {
            await prisma.playerAchievement.create({
              data: {
                playerId: purpleCapWinner.id,
                tournamentId: tournament.id,
                type: 'purple-cap',
                title: `Purple Cap - ${tournament.name}`,
                description: `Leading wicket taker in ${tournament.name} with ${maxWickets} wickets`,
                value: maxWickets,
                category: 'bowling',
                isMilestone: true,
                date: tournament.endDate || tournament.createdDate,
              }
            });
            console.log(`💜 Created Purple Cap achievement for ${purpleCapWinner.name}`);
            createdCount++;
          } catch (error) {
            console.log(`❌ Error creating Purple Cap for ${purpleCapWinner.name}: ${error.message}`);
            skippedCount++;
          }
        } else {
          console.log(`✅ Purple Cap achievement already exists for ${purpleCapWinner.name}`);
          skippedCount++;
        }
      }

      console.log('');
    }

    console.log('📊 Summary:');
    console.log(`✅ Created: ${createdCount} cap achievements`);
    console.log(`⏭️  Skipped: ${skippedCount} achievements (already existed or errors)`);
    console.log(`🏆 Total tournaments processed: ${tournaments.length}`);

    // Show final count of cap achievements
    const totalCapAchievements = await prisma.playerAchievement.count({
      where: { 
        type: { in: ['orange-cap', 'purple-cap'] }
      }
    });

    console.log(`\n🎯 Total Orange/Purple Cap achievements in database: ${totalCapAchievements}`);

  } catch (error) {
    console.error('❌ Error populating cap achievements:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run the script
populateCapAchievements();