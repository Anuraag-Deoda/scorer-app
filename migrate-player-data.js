const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function migratePlayerData() {
  console.log('🔄 Starting player data migration...');
  
  try {
    // Get all players
    const players = await prisma.player.findMany();
    console.log(`📊 Found ${players.length} players`);
    
    // Check if we have any existing PlayerStats
    const existingStats = await prisma.playerStats.count();
    console.log(`📊 Existing PlayerStats records: ${existingStats}`);
    
    if (existingStats === 0) {
      console.log('💡 No existing stats found. Creating sample career data...');
      
      // Create some sample career data for demonstration
      let createdStats = 0;
      
      for (const player of players.slice(0, 20)) { // Just first 20 players for demo
        // Create some random sample stats
        const sampleRuns = Math.floor(Math.random() * 500) + 50;
        const sampleBallsFaced = Math.floor(sampleRuns * (Math.random() * 0.5 + 0.8)); // Strike rate between 80-130
        const sampleWickets = Math.floor(Math.random() * 20) + 1;
        const sampleBallsBowled = Math.floor(sampleWickets * (Math.random() * 10 + 15)); // Strike rate between 15-25
        
        const strikeRate = sampleBallsFaced > 0 ? (sampleRuns / sampleBallsFaced) * 100 : 0;
        const economyRate = sampleBallsBowled > 0 ? (Math.floor(Math.random() * 30) + 20) / sampleBallsBowled * 6 : 0;
        
        // Create a sample PlayerStats record
        await prisma.playerStats.create({
          data: {
            playerId: player.id,
            teamId: 1, // Assuming team 1 exists
            runs: sampleRuns,
            ballsFaced: sampleBallsFaced,
            fours: Math.floor(sampleRuns * 0.3),
            sixes: Math.floor(sampleRuns * 0.1),
            wickets: sampleWickets,
            ballsBowled: sampleBallsBowled,
            runsConceded: Math.floor(sampleBallsBowled * economyRate / 6),
            maidens: Math.floor(sampleBallsBowled / 36), // Rough estimate
            strikeRate: strikeRate,
            economyRate: economyRate,
            battingAverage: strikeRate,
            bowlingAverage: sampleWickets > 0 ? (Math.floor(sampleBallsBowled * economyRate / 6) / sampleWickets) : 0,
            isSubstitute: false,
            isImpactPlayer: false,
            isManOfMatch: Math.random() > 0.8, // 20% chance
            matchDate: new Date(Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000), // Random date in last year
            venue: `Ground ${Math.floor(Math.random() * 5) + 1}`,
            matchType: 'T20',
          }
        });
        
        createdStats++;
      }
      
      console.log(`✅ Created ${createdStats} sample PlayerStats records`);
    }
    
    // Now let's create some sample career history
    const existingCareerHistory = await prisma.playerCareerHistory.count();
    console.log(`📊 Existing PlayerCareerHistory records: ${existingCareerHistory}`);
    
    if (existingCareerHistory === 0) {
      console.log('💡 Creating sample career history...');
      
      // First, let's make sure we have at least one tournament
      let tournament = await prisma.tournament.findFirst();
      if (!tournament) {
        tournament = await prisma.tournament.create({
          data: {
            name: 'Sample Tournament',
            description: 'Sample tournament for testing',
            numberOfTeams: 4,
            status: 'completed',
            tournamentType: 'round-robin-2',
            oversPerInnings: 20,
            matchType: 'T20',
            groupStageRounds: 2,
            topTeamsAdvance: 2,
          }
        });
        console.log(`✅ Created sample tournament: ${tournament.name}`);
      }
      
      // Make sure we have at least one team
      let team = await prisma.team.findFirst();
      if (!team) {
        team = await prisma.team.create({
          data: {
            name: 'Sample Team',
            homeGround: 'Sample Ground',
          }
        });
        console.log(`✅ Created sample team: ${team.name}`);
      }
      
      // Create career history for first 10 players
      let createdHistory = 0;
      for (const player of players.slice(0, 10)) {
        const playerStats = await prisma.playerStats.findFirst({
          where: { playerId: player.id }
        });
        
        if (playerStats) {
          await prisma.playerCareerHistory.create({
            data: {
              playerId: player.id,
              tournamentId: tournament.id,
              teamId: team.id,
              matchesPlayed: Math.floor(Math.random() * 10) + 5,
              runs: playerStats.runs,
              ballsFaced: playerStats.ballsFaced,
              fours: playerStats.fours,
              sixes: playerStats.sixes,
              wickets: playerStats.wickets,
              ballsBowled: playerStats.ballsBowled,
              runsConceded: playerStats.runsConceded,
              maidens: playerStats.maidens,
              battingAverage: playerStats.battingAverage,
              bowlingAverage: playerStats.bowlingAverage,
              strikeRate: playerStats.strikeRate,
              economyRate: playerStats.economyRate,
              manOfMatchAwards: playerStats.isManOfMatch ? 1 : 0,
            }
          });
          createdHistory++;
        }
      }
      
      console.log(`✅ Created ${createdHistory} career history records`);
    }
    
    // Final summary
    const finalStats = await prisma.playerStats.count();
    const finalHistory = await prisma.playerCareerHistory.count();
    
    console.log(`\n🎉 Migration completed!`);
    console.log(`📊 Total PlayerStats: ${finalStats}`);
    console.log(`📊 Total CareerHistory: ${finalHistory}`);
    console.log(`📊 Total Players: ${players.length}`);
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
  } finally {
    await prisma.$disconnect();
  }
}

// Run migration
migratePlayerData();