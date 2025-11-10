const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function migrateTeamHistory() {
  console.log('Starting team history migration...');

  try {
    // Get all teams
    const teams = await prisma.team.findMany();
    console.log(`Found ${teams.length} teams to migrate`);

    for (const team of teams) {
      console.log(`\nMigrating team: ${team.name} (ID: ${team.id})`);
      
      // Create or update team history
      await createTeamHistory(team.id);
      
      // Calculate head-to-head records
      await calculateHeadToHeadRecords(team.id);
      
      // Calculate venue records
      await calculateVenueRecords(team.id);
      
      // Calculate team compositions
      await calculateTeamCompositions(team.id);
    }

    console.log('\n✅ Team history migration completed successfully!');
  } catch (error) {
    console.error('❌ Error during migration:', error);
  } finally {
    await prisma.$disconnect();
  }
}

async function createTeamHistory(teamId) {
  // Get all tournament participations
  const tournamentTeams = await prisma.tournamentTeam.findMany({
    where: { teamId },
    include: {
      tournament: true,
    }
  });

  if (tournamentTeams.length === 0) {
    console.log(`  No tournament history found for team ${teamId}`);
    return;
  }

  // Calculate overall statistics
  let totalMatches = 0;
  let matchesWon = 0;
  let matchesLost = 0;
  let matchesTied = 0;
  let totalRunsScored = 0;
  let totalRunsConceded = 0;
  let totalOversFaced = 0;
  let totalOversBowled = 0;
  let tournamentsWon = 0;
  let finalsReached = 0;
  let playoffsReached = 0;
  let highestTeamTotal = 0;
  let lowestTeamTotal = null;
  let bestNetRunRate = -999;
  let worstNetRunRate = 999;
  let firstTournament = null;
  let lastTournament = null;

  for (const tournamentTeam of tournamentTeams) {
    totalMatches += tournamentTeam.matchesPlayed;
    matchesWon += tournamentTeam.matchesWon;
    matchesLost += tournamentTeam.matchesLost;
    matchesTied += tournamentTeam.matchesTied;
    totalRunsScored += tournamentTeam.runsScored;
    totalRunsConceded += tournamentTeam.runsConceded;
    totalOversFaced += tournamentTeam.oversFaced;
    totalOversBowled += tournamentTeam.oversBowled;

    if (tournamentTeam.netRunRate > bestNetRunRate) {
      bestNetRunRate = tournamentTeam.netRunRate;
    }
    if (tournamentTeam.netRunRate < worstNetRunRate) {
      worstNetRunRate = tournamentTeam.netRunRate;
    }

    const tournamentDate = tournamentTeam.tournament.createdDate;
    if (!firstTournament || tournamentDate < firstTournament) {
      firstTournament = tournamentDate;
    }
    if (!lastTournament || tournamentDate > lastTournament) {
      lastTournament = tournamentDate;
    }

    // Simple logic to determine tournament outcomes
    if (tournamentTeam.points > 0) {
      playoffsReached++;
      // You can enhance this logic based on your tournament structure
      if (tournamentTeam.points >= 10) { // Arbitrary threshold for winners
        tournamentsWon++;
      } else if (tournamentTeam.points >= 8) { // Arbitrary threshold for finalists
        finalsReached++;
      }
    }
  }

  const winPercentage = totalMatches > 0 ? (matchesWon / totalMatches) * 100 : 0;
  const averageNetRunRate = tournamentTeams.length > 0 
    ? tournamentTeams.reduce((sum, tt) => sum + tt.netRunRate, 0) / tournamentTeams.length 
    : 0;

  // Create or update team history
  const teamHistory = await prisma.teamHistory.upsert({
    where: { teamId },
    update: {
      totalTournaments: tournamentTeams.length,
      totalMatches,
      matchesWon,
      matchesLost,
      matchesTied,
      winPercentage,
      averageNetRunRate,
      totalRunsScored,
      totalRunsConceded,
      totalOversFaced,
      totalOversBowled,
      tournamentsWon,
      finalsReached,
      playoffsReached,
      highestTeamTotal,
      lowestTeamTotal,
      bestNetRunRate,
      worstNetRunRate,
      firstTournament,
      lastTournament,
    },
    create: {
      teamId,
      totalTournaments: tournamentTeams.length,
      totalMatches,
      matchesWon,
      matchesLost,
      matchesTied,
      winPercentage,
      averageNetRunRate,
      totalRunsScored,
      totalRunsConceded,
      totalOversFaced,
      totalOversBowled,
      tournamentsWon,
      finalsReached,
      playoffsReached,
      highestTeamTotal,
      lowestTeamTotal,
      bestNetRunRate,
      worstNetRunRate,
      firstTournament,
      lastTournament,
    }
  });

  // Create tournament histories
  for (const tournamentTeam of tournamentTeams) {
    await prisma.teamTournamentHistory.upsert({
      where: {
        teamHistoryId_tournamentId: {
          teamHistoryId: teamHistory.id,
          tournamentId: tournamentTeam.tournamentId,
        }
      },
      update: {
        points: tournamentTeam.points,
        matchesPlayed: tournamentTeam.matchesPlayed,
        matchesWon: tournamentTeam.matchesWon,
        matchesLost: tournamentTeam.matchesLost,
        matchesTied: tournamentTeam.matchesTied,
        netRunRate: tournamentTeam.netRunRate,
        runsScored: tournamentTeam.runsScored,
        runsConceded: tournamentTeam.runsConceded,
        oversFaced: tournamentTeam.oversFaced,
        oversBowled: tournamentTeam.oversBowled,
        startDate: tournamentTeam.tournament.startDate,
        endDate: tournamentTeam.tournament.endDate,
      },
      create: {
        teamHistoryId: teamHistory.id,
        tournamentId: tournamentTeam.tournamentId,
        teamId,
        points: tournamentTeam.points,
        matchesPlayed: tournamentTeam.matchesPlayed,
        matchesWon: tournamentTeam.matchesWon,
        matchesLost: tournamentTeam.matchesLost,
        matchesTied: tournamentTeam.matchesTied,
        netRunRate: tournamentTeam.netRunRate,
        runsScored: tournamentTeam.runsScored,
        runsConceded: tournamentTeam.runsConceded,
        oversFaced: tournamentTeam.oversFaced,
        oversBowled: tournamentTeam.oversBowled,
        startDate: tournamentTeam.tournament.startDate,
        endDate: tournamentTeam.tournament.endDate,
      }
    });
  }

  console.log(`  ✅ Created team history with ${tournamentTeams.length} tournaments`);
}

async function calculateHeadToHeadRecords(teamId) {
  // Get team history
  const teamHistory = await prisma.teamHistory.findUnique({
    where: { teamId }
  });

  if (!teamHistory) return;

  // Get all opponents this team has faced
  const matches = await prisma.tournamentMatch.findMany({
    where: {
      OR: [
        { team1Id: teamId },
        { team2Id: teamId },
      ],
      status: 'finished',
    },
    include: {
      tournament: true,
    }
  });

  // Group matches by opponent
  const opponentMatches = {};
  for (const match of matches) {
    const opponentId = match.team1Id === teamId ? match.team2Id : match.team1Id;
    if (!opponentId) continue;

    if (!opponentMatches[opponentId]) {
      opponentMatches[opponentId] = [];
    }
    opponentMatches[opponentId].push(match);
  }

  // Calculate head-to-head records for each opponent
  for (const [opponentId, opponentMatchList] of Object.entries(opponentMatches)) {
    const opponentIdNum = parseInt(opponentId);
    
    let matchesPlayed = opponentMatchList.length;
    let matchesWon = 0;
    let matchesLost = 0;
    let matchesTied = 0;
    let totalRunsScored = 0;
    let totalRunsConceded = 0;
    let homeWins = 0;
    let awayWins = 0;
    let neutralWins = 0;
    let recentForm = '';
    let lastMeeting = null;
    let lastResult = null;

    // Sort matches by date (most recent first)
    opponentMatchList.sort((a, b) => {
      const dateA = a.completedDate || a.scheduledDate || new Date(0);
      const dateB = b.completedDate || b.scheduledDate || new Date(0);
      return dateB - dateA;
    });

    for (const match of opponentMatchList.slice(0, 5)) { // Last 5 matches for recent form
      if (match.completedDate && (!lastMeeting || match.completedDate > lastMeeting)) {
        lastMeeting = match.completedDate;
      }

      if (match.winnerTeamId === teamId) {
        matchesWon++;
        recentForm += 'W';
        lastResult = 'won';
        
        // Determine venue type for wins
        if (match.venue && match.venue.includes('Home')) {
          homeWins++;
        } else if (match.venue && match.venue.includes('Away')) {
          awayWins++;
        } else {
          neutralWins++;
        }
      } else if (match.winnerTeamId === opponentIdNum) {
        matchesLost++;
        recentForm += 'L';
        lastResult = 'lost';
      } else {
        matchesTied++;
        recentForm += 'T';
        lastResult = 'tied';
      }

      // Extract runs from match data if available
      if (match.matchData) {
        try {
          const matchData = typeof match.matchData === 'string' 
            ? JSON.parse(match.matchData) 
            : match.matchData;
          
          if (matchData.innings) {
            for (const innings of matchData.innings) {
              if (innings.battingTeam && innings.battingTeam.id === teamId) {
                totalRunsScored += innings.score || 0;
              } else if (innings.battingTeam) {
                totalRunsConceded += innings.score || 0;
              }
            }
          }
        } catch (error) {
          console.log(`    Warning: Could not parse match data for match ${match.id}`);
        }
      }
    }

    const winPercentage = matchesPlayed > 0 ? (matchesWon / matchesPlayed) * 100 : 0;
    const averageMargin = matchesPlayed > 0 ? (totalRunsScored - totalRunsConceded) / matchesPlayed : 0;

    await prisma.teamHeadToHead.upsert({
      where: {
        teamHistoryId_opponentId: {
          teamHistoryId: teamHistory.id,
          opponentId: opponentIdNum,
        }
      },
      update: {
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageMargin,
        totalRunsScored,
        totalRunsConceded,
        recentForm: recentForm.slice(0, 5),
        lastMeeting,
        lastResult,
        homeWins,
        awayWins,
        neutralWins,
      },
      create: {
        teamHistoryId: teamHistory.id,
        teamId,
        opponentId: opponentIdNum,
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageMargin,
        totalRunsScored,
        totalRunsConceded,
        recentForm: recentForm.slice(0, 5),
        lastMeeting,
        lastResult,
        homeWins,
        awayWins,
        neutralWins,
      }
    });
  }

  console.log(`  ✅ Created ${Object.keys(opponentMatches).length} head-to-head records`);
}

async function calculateVenueRecords(teamId) {
  // Get team history
  const teamHistory = await prisma.teamHistory.findUnique({
    where: { teamId }
  });

  if (!teamHistory) return;

  // Get all matches for this team grouped by venue
  const matches = await prisma.tournamentMatch.findMany({
    where: {
      OR: [
        { team1Id: teamId },
        { team2Id: teamId },
      ],
      status: 'finished',
      venue: { not: null },
    },
    include: {
      tournament: true,
    }
  });

  // Group matches by venue
  const venueGroups = matches.reduce((acc, match) => {
    const venue = match.venue || 'Unknown';
    if (!acc[venue]) {
      acc[venue] = [];
    }
    acc[venue].push(match);
    return acc;
  }, {});

  // Calculate stats for each venue
  for (const [venue, venueMatches] of Object.entries(venueGroups)) {
    let matchesPlayed = venueMatches.length;
    let matchesWon = 0;
    let matchesLost = 0;
    let matchesTied = 0;
    let totalScored = 0;
    let totalConceded = 0;
    let highestScore = 0;
    let lowestScore = null;
    let firstMatch = null;
    let lastMatch = null;

    for (const match of venueMatches) {
      if (match.completedDate) {
        if (!firstMatch || match.completedDate < firstMatch) {
          firstMatch = match.completedDate;
        }
        if (!lastMatch || match.completedDate > lastMatch) {
          lastMatch = match.completedDate;
        }
      }

      if (match.winnerTeamId === teamId) {
        matchesWon++;
      } else if (match.winnerTeamId && match.winnerTeamId !== teamId) {
        matchesLost++;
      } else {
        matchesTied++;
      }

      // Extract runs from match data if available
      if (match.matchData) {
        try {
          const matchData = typeof match.matchData === 'string' 
            ? JSON.parse(match.matchData) 
            : match.matchData;
          
          if (matchData.innings) {
            for (const innings of matchData.innings) {
              if (innings.battingTeam && innings.battingTeam.id === teamId) {
                const score = innings.score || 0;
                totalScored += score;
                if (score > highestScore) {
                  highestScore = score;
                }
                if (lowestScore === null || score < lowestScore) {
                  lowestScore = score;
                }
              } else if (innings.battingTeam) {
                totalConceded += innings.score || 0;
              }
            }
          }
        } catch (error) {
          console.log(`    Warning: Could not parse match data for venue ${venue}`);
        }
      }
    }

    const winPercentage = matchesPlayed > 0 ? (matchesWon / matchesPlayed) * 100 : 0;
    const averageScore = matchesPlayed > 0 ? Math.round(totalScored / matchesPlayed) : 0;
    const averageConceded = matchesPlayed > 0 ? Math.round(totalConceded / matchesPlayed) : 0;
    const bestNetRunRate = averageScore - averageConceded;

    await prisma.teamVenueRecord.upsert({
      where: {
        teamHistoryId_venue: {
          teamHistoryId: teamHistory.id,
          venue,
        }
      },
      update: {
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageScore,
        averageConceded,
        highestScore,
        lowestScore,
        bestNetRunRate,
        firstMatch,
        lastMatch,
      },
      create: {
        teamHistoryId: teamHistory.id,
        teamId,
        venue,
        matchesPlayed,
        matchesWon,
        matchesLost,
        matchesTied,
        winPercentage,
        averageScore,
        averageConceded,
        highestScore,
        lowestScore,
        bestNetRunRate,
        firstMatch,
        lastMatch,
      }
    });
  }

  console.log(`  ✅ Created ${Object.keys(venueGroups).length} venue records`);
}

async function calculateTeamCompositions(teamId) {
  // Get all tournament teams for this team
  const tournamentTeams = await prisma.tournamentTeam.findMany({
    where: { teamId },
    include: {
      tournament: true,
      players: {
        include: {
          player: true,
        }
      }
    }
  });

  for (const tournamentTeam of tournamentTeams) {
    const players = tournamentTeam.players;
    
    // Analyze squad composition
    let batsmen = 0;
    let bowlers = 0;
    let allRounders = 0;
    let wicketKeepers = 0;
    let totalRating = 0;
    let highestRating = 0;
    let lowestRating = 100;

    for (const playerTeam of players) {
      const player = playerTeam.player;
      
      // Count by role
      switch (player.role) {
        case 'Batsman':
          batsmen++;
          break;
        case 'Bowler':
          bowlers++;
          break;
        case 'All-rounder':
          allRounders++;
          break;
        case 'Wicket Keeper':
          wicketKeepers++;
          break;
      }

      // Rating analysis
      const rating = player.rating || 50;
      totalRating += rating;
      if (rating > highestRating) highestRating = rating;
      if (rating < lowestRating) lowestRating = rating;
    }

    const averageRating = players.length > 0 ? totalRating / players.length : 0;
    const squadBalance = calculateSquadBalance(batsmen, bowlers, allRounders, wicketKeepers);

    await prisma.teamComposition.upsert({
      where: {
        teamId_tournamentId: {
          teamId,
          tournamentId: tournamentTeam.tournamentId,
        }
      },
      update: {
        totalPlayers: players.length,
        batsmen,
        bowlers,
        allRounders,
        wicketKeepers,
        averageRating,
        highestRating,
        lowestRating,
        squadValue: totalRating,
        squadBalance,
      },
      create: {
        teamId,
        tournamentId: tournamentTeam.tournamentId,
        totalPlayers: players.length,
        batsmen,
        bowlers,
        allRounders,
        wicketKeepers,
        averageRating,
        highestRating,
        lowestRating,
        squadValue: totalRating,
        squadBalance,
      }
    });
  }

  console.log(`  ✅ Created ${tournamentTeams.length} team composition records`);
}

function calculateSquadBalance(batsmen, bowlers, allRounders, wicketKeepers) {
  // Simple balance calculation - ideal squad has good distribution
  const total = batsmen + bowlers + allRounders + wicketKeepers;
  if (total === 0) return 0;

  // Ideal ratios (approximate)
  const idealBatsmen = 0.4; // 40%
  const idealBowlers = 0.35; // 35%
  const idealAllRounders = 0.2; // 20%
  const idealWicketKeepers = 0.05; // 5%

  const actualBatsmen = batsmen / total;
  const actualBowlers = bowlers / total;
  const actualAllRounders = allRounders / total;
  const actualWicketKeepers = wicketKeepers / total;

  // Calculate deviation from ideal
  const deviation = Math.abs(actualBatsmen - idealBatsmen) +
                   Math.abs(actualBowlers - idealBowlers) +
                   Math.abs(actualAllRounders - idealAllRounders) +
                   Math.abs(actualWicketKeepers - idealWicketKeepers);

  // Convert to balance score (higher is better)
  return Math.max(0, 100 - (deviation * 100));
}

// Run the migration
migrateTeamHistory();