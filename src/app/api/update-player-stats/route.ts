import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { detectAndCreateAchievements } from '../player-achievements/route';

const prisma = new PrismaClient();

function normalizeName(s?: string) {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { matchData, tournamentId, matchId, tournamentMatchId } = body;

    // Build name->id maps for players and teams (resolve by names, not ids)
    const [dbPlayers, dbTeams] = await Promise.all([
      prisma.player.findMany({ select: { id: true, name: true } }),
      prisma.team.findMany({ select: { id: true, name: true } }),
    ]);
    const playerNameToId = new Map(dbPlayers.map(p => [normalizeName(p.name), p.id]));
    const teamNameToId = new Map(dbTeams.map(t => [normalizeName(t.name), t.id]));

    if (!matchData) {
      return NextResponse.json({ error: 'Match data is required' }, { status: 400 });
    }

    const results = [];
    const achievements = [];

    // Process each team's players
    for (const team of matchData.teams) {
      const teamNameNorm = normalizeName(team.name);
      const dbTeamId = teamNameToId.get(teamNameNorm) ?? team.id;
      for (const player of team.players) {
        const dbPlayerId = playerNameToId.get(normalizeName(player.name));
        if (!dbPlayerId || !dbTeamId) {
          // Skip if we cannot resolve
          continue;
        }
        // Calculate player stats from match data
        let runs = 0, ballsFaced = 0, fours = 0, sixes = 0;
        let wickets = 0, ballsBowled = 0, runsConceded = 0, maidens = 0;

        // Aggregate batting stats
        matchData.innings.forEach((innings: any) => {
          const battingTeamName = normalizeName(innings?.battingTeam?.name);
          if (battingTeamName === teamNameNorm) {
            innings.timeline.forEach((ball: any) => {
              if (ball.batsmanId === player.id) {
                if (ball.event === 'run') {
                  runs += ball.runs;
                  ballsFaced += 1;
                  if (ball.runs === 4) fours += 1;
                  if (ball.runs === 6) sixes += 1;
                } else if (["lb", "b", "w"].includes(ball.event)) {
                  ballsFaced += 1;
                }
              }
            });
          }
        });

        // Aggregate bowling stats
        matchData.innings.forEach((innings: any) => {
          const bowlingTeamName = normalizeName(innings?.bowlingTeam?.name);
          if (bowlingTeamName === teamNameNorm) {
            let overBalls = 0;
            let overRuns = 0;
            
            innings.timeline.forEach((ball: any) => {
              if (ball.bowlerId === player.id) {
                if (!['wd', 'nb'].includes(ball.event)) {
                  ballsBowled += 1;
                  overBalls += 1;
                }
                runsConceded += ball.runs + ball.extras;
                overRuns += ball.runs + ball.extras;
                
                if (ball.isWicket) {
                  wickets += 1;
                }
                
                // Check for maiden over
                if (overBalls === 6) {
                  if (overRuns === 0) maidens += 1;
                  overBalls = 0;
                  overRuns = 0;
                }
              }
            });
          }
        });

        // Calculate rates
        const strikeRate = ballsFaced > 0 ? (runs / ballsFaced) * 100 : 0;
        const economyRate = ballsBowled > 0 ? (runsConceded / ballsBowled) * 6 : 0;
        const battingAverage = ballsFaced > 0 ? runs / ballsFaced * 100 : 0;
        const bowlingAverage = wickets > 0 ? runsConceded / wickets : 0;

        // Determine if player is Man of the Match (simplified logic)
        const isManOfMatch = matchData.manOfMatch?.playerId === player.id;

        // Create player stats record
        const playerStats = await prisma.playerStats.create({
          data: {
            matchId: matchId ? parseInt(matchId) : null,
            tournamentMatchId,
            playerId: dbPlayerId,
            teamId: dbTeamId,
            tournamentId,
            runs,
            ballsFaced,
            fours,
            sixes,
            wickets,
            ballsBowled,
            runsConceded,
            maidens,
            strikeRate,
            economyRate,
            battingAverage,
            bowlingAverage,
            isSubstitute: false,
            isImpactPlayer: false,
            isManOfMatch,
            matchDate: new Date(),
            venue: matchData.venue,
            matchType: matchData.matchType || 'T20',
          }
        });

        results.push(playerStats);

        // Detect mid-tournament team changes and create transfers
        if (tournamentId) {
          // Find any active (leftDate null) history for this player in this tournament
          const activeHistories = await prisma.playerCareerHistory.findMany({
            where: { playerId: dbPlayerId, tournamentId, leftDate: null },
          });
          const activeOther = activeHistories.find(h => h.teamId !== dbTeamId);
          if (activeOther) {
            // Close previous team association
            await prisma.playerCareerHistory.updateMany({
              where: { id: activeOther.id },
              data: { leftDate: new Date() },
            });
            // Create transfer record
            await prisma.playerTransfer.create({
              data: {
                playerId: dbPlayerId,
                fromTeamId: activeOther.teamId,
                toTeamId: dbTeamId,
                tournamentId,
                transferType: 'tournament_change',
                transferDate: new Date(),
              },
            });
          }

          await prisma.playerCareerHistory.upsert({
            where: {
              playerId_tournamentId_teamId: {
                playerId: dbPlayerId,
                tournamentId,
                teamId: dbTeamId,
              }
            },
            update: {
              matchesPlayed: { increment: 1 },
              runs: { increment: runs },
              ballsFaced: { increment: ballsFaced },
              fours: { increment: fours },
              sixes: { increment: sixes },
              wickets: { increment: wickets },
              ballsBowled: { increment: ballsBowled },
              runsConceded: { increment: runsConceded },
              maidens: { increment: maidens },
              manOfMatchAwards: isManOfMatch ? { increment: 1 } : undefined,
            },
            create: {
              playerId: dbPlayerId,
              tournamentId,
              teamId: dbTeamId,
              matchesPlayed: 1,
              runs,
              ballsFaced,
              fours,
              sixes,
              wickets,
              ballsBowled,
              runsConceded,
              maidens,
              manOfMatchAwards: isManOfMatch ? 1 : 0,
            }
          });

          // Recalculate averages for career history
          const careerHistory = await prisma.playerCareerHistory.findUnique({
            where: {
              playerId_tournamentId_teamId: {
                playerId: dbPlayerId,
                tournamentId,
                teamId: dbTeamId,
              }
            }
          });

          if (careerHistory) {
            const newBattingAverage = careerHistory.ballsFaced > 0 ? 
              (careerHistory.runs / careerHistory.ballsFaced) * 100 : null;
            const newBowlingAverage = careerHistory.wickets > 0 ? 
              careerHistory.runsConceded / careerHistory.wickets : null;
            const newStrikeRate = careerHistory.ballsFaced > 0 ? 
              (careerHistory.runs / careerHistory.ballsFaced) * 100 : null;
            const newEconomyRate = careerHistory.ballsBowled > 0 ? 
              (careerHistory.runsConceded / careerHistory.ballsBowled) * 6 : null;

            await prisma.playerCareerHistory.update({
              where: { id: careerHistory.id },
              data: {
                battingAverage: newBattingAverage,
                bowlingAverage: newBowlingAverage,
                strikeRate: newStrikeRate,
                economyRate: newEconomyRate,
              }
            });
          }
        }

        // Detect and create achievements
        if (runs > 0 || wickets > 0 || isManOfMatch) {
          const matchContext = {
            tournamentId,
            matchId: matchId ? parseInt(matchId) : null,
            venue: matchData.venue,
            opponent: matchData.teams.find((t: any) => normalizeName(t.name) !== teamNameNorm)?.name,
          };

          const playerAchievements = await detectAndCreateAchievements(
            { ...playerStats, isManOfMatch },
            matchContext
          );
          achievements.push(...playerAchievements);
        }
      }
    }

    return NextResponse.json({ 
      message: 'Player stats updated successfully', 
      stats: results,
      achievements: achievements.length,
    });

  } catch (error) {
    console.error('Error updating player stats:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}