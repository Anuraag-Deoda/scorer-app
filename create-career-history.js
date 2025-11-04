const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function createCareerHistory() {
  try {
    console.log('🏏 Creating comprehensive career history and transfer records...');
    
    // Clear existing career history and transfers
    console.log('🧹 Clearing existing career history and transfers...');
    await prisma.playerCareerHistory.deleteMany({});
    await prisma.playerTransfer.deleteMany({});
    
    // Get all tournaments
    const tournaments = await prisma.tournament.findMany({
      orderBy: { createdDate: 'asc' }
    });
    
    console.log(`📊 Processing ${tournaments.length} tournaments...`);
    
    // Track player team associations across tournaments
    const playerTournamentTeams = new Map(); // playerId -> [{ tournamentId, teamName, teamId }]
    
    // First pass: Collect all player-team associations from matches
    for (const tournament of tournaments) {
      console.log(`\n🏆 Analyzing tournament: ${tournament.name}`);
      
      const matches = await prisma.tournamentMatch.findMany({
        where: { 
          tournamentId: tournament.id,
          matchData: { not: null },
          status: 'finished'
        }
      });
      
      console.log(`   📊 Found ${matches.length} completed matches`);
      
      // Track which players played for which teams in this tournament
      const tournamentPlayerTeams = new Map(); // playerId -> teamName
      
      for (const match of matches) {
        const matchData = match.matchData;
        
        if (matchData.teams && Array.isArray(matchData.teams)) {
          for (const team of matchData.teams) {
            if (team.players && Array.isArray(team.players)) {
              for (const player of team.players) {
                // Find database player by name
                const dbPlayer = await prisma.player.findFirst({
                  where: { name: player.name }
                });
                
                if (dbPlayer) {
                  // Record this player-team association for this tournament
                  if (!tournamentPlayerTeams.has(dbPlayer.id)) {
                    tournamentPlayerTeams.set(dbPlayer.id, {
                      teamName: team.name,
                      playerName: player.name
                    });
                  }
                  
                  // Add to global tracking
                  if (!playerTournamentTeams.has(dbPlayer.id)) {
                    playerTournamentTeams.set(dbPlayer.id, []);
                  }
                  
                  const playerHistory = playerTournamentTeams.get(dbPlayer.id);
                  
                  // Check if this tournament-team combo already exists
                  const existingEntry = playerHistory.find(entry => 
                    entry.tournamentId === tournament.id && entry.teamName === team.name
                  );
                  
                  if (!existingEntry) {
                    // Find database team
                    const dbTeam = await prisma.team.findFirst({
                      where: { name: team.name }
                    });
                    
                    if (dbTeam) {
                      playerHistory.push({
                        tournamentId: tournament.id,
                        tournamentName: tournament.name,
                        teamName: team.name,
                        teamId: dbTeam.id,
                        playerName: player.name
                      });
                    }
                  }
                }
              }
            }
          }
        }
      }
      
      console.log(`   👥 Found ${tournamentPlayerTeams.size} unique players in this tournament`);
    }
    
    console.log(`\n📊 Total unique players tracked: ${playerTournamentTeams.size}`);
    
    // Second pass: Create career history and transfer records
    let totalCareerRecords = 0;
    let totalTransfers = 0;
    
    for (const [playerId, tournamentHistory] of playerTournamentTeams.entries()) {
      const player = await prisma.player.findUnique({ where: { id: playerId } });
      if (!player) continue;
      
      console.log(`\n👤 Processing ${player.name} (${tournamentHistory.length} tournament entries)`);
      
      // Sort by tournament creation date to get chronological order
      tournamentHistory.sort((a, b) => {
        const tournamentA = tournaments.find(t => t.id === a.tournamentId);
        const tournamentB = tournaments.find(t => t.id === b.tournamentId);
        return new Date(tournamentA.createdDate) - new Date(tournamentB.createdDate);
      });
      
      let previousTeamId = null;
      
      for (let i = 0; i < tournamentHistory.length; i++) {
        const entry = tournamentHistory[i];
        
        console.log(`   🏆 ${entry.tournamentName} - ${entry.teamName}`);
        
        // Calculate stats for this player in this tournament-team combination
        const playerStats = await prisma.playerStats.findMany({
          where: {
            playerId: playerId,
            tournamentId: entry.tournamentId,
            teamId: entry.teamId
          }
        });
        
        // Aggregate stats
        const aggregatedStats = playerStats.reduce((acc, stat) => ({
          matchesPlayed: acc.matchesPlayed + 1,
          runs: acc.runs + stat.runs,
          ballsFaced: acc.ballsFaced + stat.ballsFaced,
          fours: acc.fours + stat.fours,
          sixes: acc.sixes + stat.sixes,
          wickets: acc.wickets + stat.wickets,
          ballsBowled: acc.ballsBowled + stat.ballsBowled,
          runsConceded: acc.runsConceded + stat.runsConceded,
          maidens: acc.maidens + stat.maidens,
          manOfMatchAwards: acc.manOfMatchAwards + (stat.isManOfMatch ? 1 : 0)
        }), {
          matchesPlayed: 0, runs: 0, ballsFaced: 0, fours: 0, sixes: 0,
          wickets: 0, ballsBowled: 0, runsConceded: 0, maidens: 0, manOfMatchAwards: 0
        });
        
        // Calculate averages
        const battingAverage = aggregatedStats.ballsFaced > 0 ? 
          (aggregatedStats.runs / aggregatedStats.ballsFaced) * 100 : null;
        const bowlingAverage = aggregatedStats.wickets > 0 ? 
          aggregatedStats.runsConceded / aggregatedStats.wickets : null;
        const strikeRate = aggregatedStats.ballsFaced > 0 ? 
          (aggregatedStats.runs / aggregatedStats.ballsFaced) * 100 : null;
        const economyRate = aggregatedStats.ballsBowled > 0 ? 
          (aggregatedStats.runsConceded / aggregatedStats.ballsBowled) * 6 : null;
        
        // Create career history record
        await prisma.playerCareerHistory.create({
          data: {
            playerId: playerId,
            tournamentId: entry.tournamentId,
            teamId: entry.teamId,
            matchesPlayed: aggregatedStats.matchesPlayed,
            runs: aggregatedStats.runs,
            ballsFaced: aggregatedStats.ballsFaced,
            fours: aggregatedStats.fours,
            sixes: aggregatedStats.sixes,
            wickets: aggregatedStats.wickets,
            ballsBowled: aggregatedStats.ballsBowled,
            runsConceded: aggregatedStats.runsConceded,
            maidens: aggregatedStats.maidens,
            catches: 0, // Would need fielding data
            stumpings: 0,
            runOuts: 0,
            battingAverage,
            bowlingAverage,
            strikeRate,
            economyRate,
            manOfMatchAwards: aggregatedStats.manOfMatchAwards,
            role: player.role,
            captaincy: false, // Would need captaincy data
            joinedDate: new Date(), // Would need actual join date
            leftDate: null
          }
        });
        
        totalCareerRecords++;
        
        console.log(`     📊 ${aggregatedStats.matchesPlayed} matches, ${aggregatedStats.runs} runs, ${aggregatedStats.wickets} wickets`);
        
        // Create transfer record if team changed
        if (previousTeamId !== null && previousTeamId !== entry.teamId) {
          await prisma.playerTransfer.create({
            data: {
              playerId: playerId,
              fromTeamId: previousTeamId,
              toTeamId: entry.teamId,
              tournamentId: entry.tournamentId,
              transferType: 'tournament_change',
              transferDate: new Date(),
              reason: `Moved to ${entry.teamName} for ${entry.tournamentName}`,
              isActive: true
            }
          });
          
          totalTransfers++;
          console.log(`     🔄 Transfer recorded: moved to ${entry.teamName}`);
        } else if (previousTeamId === null) {
          // First tournament - record as initial team
          await prisma.playerTransfer.create({
            data: {
              playerId: playerId,
              fromTeamId: null,
              toTeamId: entry.teamId,
              tournamentId: entry.tournamentId,
              transferType: 'initial_team',
              transferDate: new Date(),
              reason: `Initial team: ${entry.teamName} in ${entry.tournamentName}`,
              isActive: true
            }
          });
          
          totalTransfers++;
          console.log(`     🆕 Initial team recorded: ${entry.teamName}`);
        }
        
        previousTeamId = entry.teamId;
      }
    }
    
    console.log(`\n🎉 Career history creation completed!`);
    console.log(`📊 Total career records created: ${totalCareerRecords}`);
    console.log(`📊 Total transfer records created: ${totalTransfers}`);
    
    // Show sample for Anuraag
    const anuraag = await prisma.player.findFirst({ where: { name: 'Anuraag' } });
    if (anuraag) {
      console.log(`\n👤 Anuraag's career summary:`);
      
      const careerHistory = await prisma.playerCareerHistory.findMany({
        where: { playerId: anuraag.id },
        include: {
          tournament: { select: { name: true } },
          team: { select: { name: true } }
        },
        orderBy: { joinedDate: 'asc' }
      });
      
      console.log(`📊 Career across ${careerHistory.length} tournament-team combinations:`);
      careerHistory.forEach(history => {
        console.log(`   ${history.tournament.name} - ${history.team.name}:`);
        console.log(`     ${history.matchesPlayed} matches, ${history.runs} runs, ${history.wickets} wickets`);
        console.log(`     Strike Rate: ${history.strikeRate?.toFixed(1) || 'N/A'}, Economy: ${history.economyRate?.toFixed(2) || 'N/A'}`);
      });
      
      const transfers = await prisma.playerTransfer.findMany({
        where: { playerId: anuraag.id },
        include: {
          fromTeam: { select: { name: true } },
          toTeam: { select: { name: true } },
          tournament: { select: { name: true } }
        },
        orderBy: { transferDate: 'asc' }
      });
      
      console.log(`\n🔄 Transfer history (${transfers.length} transfers):`);
      transfers.forEach(transfer => {
        const from = transfer.fromTeam?.name || 'New Player';
        const to = transfer.toTeam.name;
        const tournament = transfer.tournament?.name || 'Unknown';
        console.log(`   ${from} → ${to} (${tournament}) - ${transfer.transferType}`);
      });
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

createCareerHistory();