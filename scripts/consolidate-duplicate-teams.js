const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function consolidateDuplicateTeams() {
  console.log('Starting team consolidation...');

  try {
    // Get all teams
    const allTeams = await prisma.team.findMany({
      orderBy: {
        id: 'asc'
      }
    });

    console.log(`Found ${allTeams.length} total teams`);

    // Group teams by name (case-insensitive)
    const teamGroups = {};
    for (const team of allTeams) {
      const normalizedName = team.name.toLowerCase().trim();
      if (!teamGroups[normalizedName]) {
        teamGroups[normalizedName] = [];
      }
      teamGroups[normalizedName].push(team);
    }

    console.log(`Found ${Object.keys(teamGroups).length} unique team names`);

    // Process each group
    for (const [teamName, teams] of Object.entries(teamGroups)) {
      if (teams.length > 1) {
        console.log(`\n📋 Processing duplicates for "${teams[0].name}": ${teams.length} entries`);
        
        // Keep the first team (lowest ID) as the primary
        const primaryTeam = teams[0];
        const duplicateTeams = teams.slice(1);
        
        console.log(`  ✅ Keeping primary team: ID ${primaryTeam.id}`);
        console.log(`  🗑️  Consolidating ${duplicateTeams.length} duplicates: ${duplicateTeams.map(t => t.id).join(', ')}`);

        // Update the primary team with the best available data
        let updatedData = {
          logo: primaryTeam.logo,
          homeGround: primaryTeam.homeGround,
          foundedDate: primaryTeam.foundedDate,
        };

        // Merge data from duplicates (prefer non-null values)
        for (const duplicate of duplicateTeams) {
          if (!updatedData.logo && duplicate.logo) {
            updatedData.logo = duplicate.logo;
          }
          if (!updatedData.homeGround && duplicate.homeGround) {
            updatedData.homeGround = duplicate.homeGround;
          }
          if (!updatedData.foundedDate && duplicate.foundedDate) {
            updatedData.foundedDate = duplicate.foundedDate;
          }
        }

        // Update primary team with merged data
        await prisma.team.update({
          where: { id: primaryTeam.id },
          data: updatedData
        });

        // Consolidate all references to duplicates
        for (const duplicate of duplicateTeams) {
          await consolidateTeamReferences(duplicate.id, primaryTeam.id);
        }

        // Delete duplicate teams
        for (const duplicate of duplicateTeams) {
          await prisma.team.delete({
            where: { id: duplicate.id }
          });
          console.log(`    ❌ Deleted duplicate team ID ${duplicate.id}`);
        }

        console.log(`  ✅ Consolidated "${teams[0].name}" successfully`);
      } else {
        console.log(`✅ "${teams[0].name}" - No duplicates found`);
      }
    }

    console.log('\n🎉 Team consolidation completed successfully!');
    
    // Show final stats
    const finalTeamCount = await prisma.team.count();
    console.log(`📊 Final team count: ${finalTeamCount} (reduced from ${allTeams.length})`);

  } catch (error) {
    console.error('❌ Error during team consolidation:', error);
  } finally {
    await prisma.$disconnect();
  }
}

async function consolidateTeamReferences(duplicateTeamId, primaryTeamId) {
  console.log(`    🔄 Consolidating references from team ${duplicateTeamId} to ${primaryTeamId}`);

  try {
    // Update TournamentTeam references
    const tournamentTeams = await prisma.tournamentTeam.findMany({
      where: { teamId: duplicateTeamId }
    });

    for (const tournamentTeam of tournamentTeams) {
      // Check if primary team already exists in this tournament
      const existingTournamentTeam = await prisma.tournamentTeam.findUnique({
        where: {
          tournamentId_teamId: {
            tournamentId: tournamentTeam.tournamentId,
            teamId: primaryTeamId
          }
        }
      });

      if (existingTournamentTeam) {
        // Merge the stats
        await prisma.tournamentTeam.update({
          where: { id: existingTournamentTeam.id },
          data: {
            points: Math.max(existingTournamentTeam.points, tournamentTeam.points),
            matchesPlayed: Math.max(existingTournamentTeam.matchesPlayed, tournamentTeam.matchesPlayed),
            matchesWon: Math.max(existingTournamentTeam.matchesWon, tournamentTeam.matchesWon),
            matchesLost: Math.max(existingTournamentTeam.matchesLost, tournamentTeam.matchesLost),
            matchesTied: Math.max(existingTournamentTeam.matchesTied, tournamentTeam.matchesTied),
            netRunRate: tournamentTeam.netRunRate !== 0 ? tournamentTeam.netRunRate : existingTournamentTeam.netRunRate,
            runsScored: Math.max(existingTournamentTeam.runsScored, tournamentTeam.runsScored),
            runsConceded: Math.max(existingTournamentTeam.runsConceded, tournamentTeam.runsConceded),
            oversFaced: Math.max(existingTournamentTeam.oversFaced, tournamentTeam.oversFaced),
            oversBowled: Math.max(existingTournamentTeam.oversBowled, tournamentTeam.oversBowled),
          }
        });

        // Move players from duplicate tournament team to primary
        const duplicatePlayers = await prisma.tournamentTeamPlayer.findMany({
          where: { tournamentTeamId: tournamentTeam.id }
        });

        for (const player of duplicatePlayers) {
          // Check if player already exists in primary tournament team
          const existingPlayer = await prisma.tournamentTeamPlayer.findUnique({
            where: {
              tournamentTeamId_playerId: {
                tournamentTeamId: existingTournamentTeam.id,
                playerId: player.playerId
              }
            }
          });

          if (!existingPlayer) {
            await prisma.tournamentTeamPlayer.create({
              data: {
                tournamentTeamId: existingTournamentTeam.id,
                playerId: player.playerId
              }
            });
          }
        }

        // Delete duplicate tournament team
        await prisma.tournamentTeamPlayer.deleteMany({
          where: { tournamentTeamId: tournamentTeam.id }
        });
        await prisma.tournamentTeam.delete({
          where: { id: tournamentTeam.id }
        });
      } else {
        // Just update the team reference
        await prisma.tournamentTeam.update({
          where: { id: tournamentTeam.id },
          data: { teamId: primaryTeamId }
        });
      }
    }

    // Update TournamentMatch references
    await prisma.tournamentMatch.updateMany({
      where: { team1Id: duplicateTeamId },
      data: { team1Id: primaryTeamId }
    });

    await prisma.tournamentMatch.updateMany({
      where: { team2Id: duplicateTeamId },
      data: { team2Id: primaryTeamId }
    });

    await prisma.tournamentMatch.updateMany({
      where: { winnerTeamId: duplicateTeamId },
      data: { winnerTeamId: primaryTeamId }
    });

    await prisma.tournamentMatch.updateMany({
      where: { loserTeamId: duplicateTeamId },
      data: { loserTeamId: primaryTeamId }
    });

    // Update Match references
    await prisma.match.updateMany({
      where: { team1Id: duplicateTeamId },
      data: { team1Id: primaryTeamId }
    });

    await prisma.match.updateMany({
      where: { team2Id: duplicateTeamId },
      data: { team2Id: primaryTeamId }
    });

    // Update other references
    await prisma.innings.updateMany({
      where: { battingTeamId: duplicateTeamId },
      data: { battingTeamId: primaryTeamId }
    });

    await prisma.innings.updateMany({
      where: { bowlingTeamId: duplicateTeamId },
      data: { bowlingTeamId: primaryTeamId }
    });

    await prisma.playerStats.updateMany({
      where: { teamId: duplicateTeamId },
      data: { teamId: primaryTeamId }
    });

    await prisma.playerCareerHistory.updateMany({
      where: { teamId: duplicateTeamId },
      data: { teamId: primaryTeamId }
    });

    await prisma.playerTransfer.updateMany({
      where: { fromTeamId: duplicateTeamId },
      data: { fromTeamId: primaryTeamId }
    });

    await prisma.playerTransfer.updateMany({
      where: { toTeamId: duplicateTeamId },
      data: { toTeamId: primaryTeamId }
    });

    await prisma.partnershipRecord.updateMany({
      where: { teamId: duplicateTeamId },
      data: { teamId: primaryTeamId }
    });

    // Update team history references
    const duplicateTeamHistory = await prisma.teamHistory.findUnique({
      where: { teamId: duplicateTeamId }
    });

    if (duplicateTeamHistory) {
      const primaryTeamHistory = await prisma.teamHistory.findUnique({
        where: { teamId: primaryTeamId }
      });

      if (primaryTeamHistory) {
        // Merge team histories
        await prisma.teamHistory.update({
          where: { id: primaryTeamHistory.id },
          data: {
            totalTournaments: Math.max(primaryTeamHistory.totalTournaments, duplicateTeamHistory.totalTournaments),
            totalMatches: Math.max(primaryTeamHistory.totalMatches, duplicateTeamHistory.totalMatches),
            matchesWon: Math.max(primaryTeamHistory.matchesWon, duplicateTeamHistory.matchesWon),
            matchesLost: Math.max(primaryTeamHistory.matchesLost, duplicateTeamHistory.matchesLost),
            matchesTied: Math.max(primaryTeamHistory.matchesTied, duplicateTeamHistory.matchesTied),
            totalRunsScored: Math.max(primaryTeamHistory.totalRunsScored, duplicateTeamHistory.totalRunsScored),
            totalRunsConceded: Math.max(primaryTeamHistory.totalRunsConceded, duplicateTeamHistory.totalRunsConceded),
            tournamentsWon: Math.max(primaryTeamHistory.tournamentsWon, duplicateTeamHistory.tournamentsWon),
            finalsReached: Math.max(primaryTeamHistory.finalsReached, duplicateTeamHistory.finalsReached),
            playoffsReached: Math.max(primaryTeamHistory.playoffsReached, duplicateTeamHistory.playoffsReached),
            highestTeamTotal: Math.max(primaryTeamHistory.highestTeamTotal, duplicateTeamHistory.highestTeamTotal),
            bestNetRunRate: Math.max(primaryTeamHistory.bestNetRunRate, duplicateTeamHistory.bestNetRunRate),
            worstNetRunRate: Math.min(primaryTeamHistory.worstNetRunRate, duplicateTeamHistory.worstNetRunRate),
            firstTournament: primaryTeamHistory.firstTournament && duplicateTeamHistory.firstTournament 
              ? (primaryTeamHistory.firstTournament < duplicateTeamHistory.firstTournament ? primaryTeamHistory.firstTournament : duplicateTeamHistory.firstTournament)
              : primaryTeamHistory.firstTournament || duplicateTeamHistory.firstTournament,
            lastTournament: primaryTeamHistory.lastTournament && duplicateTeamHistory.lastTournament 
              ? (primaryTeamHistory.lastTournament > duplicateTeamHistory.lastTournament ? primaryTeamHistory.lastTournament : duplicateTeamHistory.lastTournament)
              : primaryTeamHistory.lastTournament || duplicateTeamHistory.lastTournament,
          }
        });

        // Update related records
        await prisma.teamTournamentHistory.updateMany({
          where: { teamHistoryId: duplicateTeamHistory.id },
          data: { teamHistoryId: primaryTeamHistory.id, teamId: primaryTeamId }
        });

        await prisma.teamHeadToHead.updateMany({
          where: { teamHistoryId: duplicateTeamHistory.id },
          data: { teamHistoryId: primaryTeamHistory.id, teamId: primaryTeamId }
        });

        await prisma.teamVenueRecord.updateMany({
          where: { teamHistoryId: duplicateTeamHistory.id },
          data: { teamHistoryId: primaryTeamHistory.id, teamId: primaryTeamId }
        });

        // Delete duplicate team history
        await prisma.teamHistory.delete({
          where: { id: duplicateTeamHistory.id }
        });
      } else {
        // Just update the team reference
        await prisma.teamHistory.update({
          where: { id: duplicateTeamHistory.id },
          data: { teamId: primaryTeamId }
        });
      }
    }

    await prisma.teamComposition.updateMany({
      where: { teamId: duplicateTeamId },
      data: { teamId: primaryTeamId }
    });

    console.log(`    ✅ Successfully consolidated references for team ${duplicateTeamId}`);

  } catch (error) {
    console.error(`    ❌ Error consolidating references for team ${duplicateTeamId}:`, error);
    throw error;
  }
}

// Run the consolidation
consolidateDuplicateTeams();