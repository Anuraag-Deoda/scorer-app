import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request, { params }) {
  try {
    const { id: tournamentId } = await params;

    // Fetch tournament with teams and matches
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        teams: {
          include: {
            team: true,
            players: {
              include: { player: true },
            },
          },
        },
        matches: true,
      },
    });

    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    // Get all teams for mapping
    const allTeams = await prisma.team.findMany();
    const teamMap = new Map(allTeams.map(team => [team.id, team]));

    // Transform to match frontend expectations
    const transformedTournament = {
      id: tournament.id,
      name: tournament.name,
      description: tournament.description,
      numberOfTeams: tournament.numberOfTeams,
      status: tournament.status,
      startDate: tournament.startDate,
      endDate: tournament.endDate,
      createdDate: tournament.createdDate,
      updatedDate: tournament.updatedDate,
      settings: {
        tournamentType: tournament.tournamentType,
        oversPerInnings: tournament.oversPerInnings,
        matchType: tournament.matchType,
        groupStageRounds: tournament.groupStageRounds,
        topTeamsAdvance: tournament.topTeamsAdvance,
      },
      teams: tournament.teams.map(tt => ({
        id: tt.team.id,
        name: tt.team.name,
        logo: tt.team.logo,
        homeGround: tt.team.homeGround,
        players: tt.players.map(tp => tp.player.id),
        points: tt.points,
        matchesPlayed: tt.matchesPlayed,
        matchesWon: tt.matchesWon,
        matchesLost: tt.matchesLost,
        matchesTied: tt.matchesTied,
        netRunRate: tt.netRunRate,
        runsScored: tt.runsScored,
        runsConceded: tt.runsConceded,
        oversFaced: tt.oversFaced,
        oversBowled: tt.oversBowled,
      })),
      matches: tournament.matches.map(match => {
        const team1 = match.team1Id ? teamMap.get(match.team1Id) : null;
        const team2 = match.team2Id ? teamMap.get(match.team2Id) : null;
        return {
          id: match.id,
          tournamentId: match.tournamentId,
          team1Id: match.team1Id,
          team2Id: match.team2Id,
          team1Name: team1?.name || 'TBD',
          team2Name: team2?.name || 'TBD',
          matchNumber: match.matchNumber,
          round: match.round,
          status: match.status,
          venue: match.venue,
          result: match.result,
          winnerTeamId: match.winnerTeamId,
          loserTeamId: match.loserTeamId,
          matchData: match.matchData,
          scheduledDate: match.scheduledDate,
          completedDate: match.completedDate,
        };
      }),
      awards: tournament.playerOfSeriesId ? {
        playerOfSeriesId: tournament.playerOfSeriesId,
        playerOfSeriesName: tournament.playerOfSeriesName,
      } : undefined,
    };

    return NextResponse.json({ tournament: transformedTournament });
  } catch (error) {
    console.error('Error fetching tournament:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tournament', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tournamentId } = await params;
    const body = await request.json();
    const { matches, teams, status, awards } = body;

    // Update tournament status if provided
    if (status) {
      await prisma.tournament.update({
        where: { id: tournamentId },
        data: { 
          status,
          updatedDate: new Date(),
          ...(awards?.playerOfSeriesId && {
            playerOfSeriesId: awards.playerOfSeriesId,
            playerOfSeriesName: awards.playerOfSeriesName,
          }),
        },
      });
    }

    // Update teams if provided
    if (teams) {
      for (const teamData of teams) {
        await prisma.tournamentTeam.updateMany({
          where: {
            tournamentId,
            teamId: teamData.id,
          },
          data: {
            points: teamData.points,
            matchesPlayed: teamData.matchesPlayed,
            matchesWon: teamData.matchesWon,
            matchesLost: teamData.matchesLost,
            matchesTied: teamData.matchesTied,
            netRunRate: teamData.netRunRate,
            runsScored: teamData.runsScored,
            runsConceded: teamData.runsConceded,
            oversFaced: teamData.oversFaced,
            oversBowled: teamData.oversBowled,
          },
        });
      }
    }

    // Update matches if provided
    if (matches) {
      // First get all existing matches for this tournament to map frontend IDs to database IDs
      const existingMatches = await prisma.tournamentMatch.findMany({
        where: {
          tournamentId: tournamentId,
        },
        select: {
          id: true,
          matchNumber: true,
        },
      });

      // Create a mapping from match number to database ID
      const matchNumberToIdMap = new Map<number, string>();
      for (const match of existingMatches) {
        matchNumberToIdMap.set(match.matchNumber, match.id);
      }

      for (const matchData of matches) {
        // Skip if matchData is missing required fields
        if (!matchData.matchNumber) {
          console.warn('Skipping match update: missing match number');
          continue;
        }

        // Get the actual database ID using the match number
        const databaseMatchId = matchNumberToIdMap.get(matchData.matchNumber);
        if (!databaseMatchId) {
          console.warn(`Skipping match update: match number ${matchData.matchNumber} not found in tournament ${tournamentId}`);
          continue;
        }

        try {
          await prisma.tournamentMatch.update({
            where: { id: databaseMatchId },
            data: {
              status: matchData.status,
              result: matchData.result,
              winnerTeamId: matchData.winnerTeamId,
              loserTeamId: matchData.loserTeamId,
              matchData: matchData.matchData,
              completedDate: matchData.completedDate,
            },
          });
        } catch (error) {
          console.error(`Error updating match ${matchData.matchNumber}:`, error);
          // Continue with other matches even if one fails
        }
      }
    }

    return NextResponse.json({ message: 'Tournament updated successfully' });
  } catch (error) {
    console.error('Error updating tournament:', error);
    return NextResponse.json(
      { error: 'Failed to update tournament' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: tournamentId } = await params;

    // Delete tournament (cascades to teams and matches)
    await prisma.tournament.delete({
      where: { id: tournamentId },
    });

    return NextResponse.json({ message: 'Tournament deleted successfully' });
  } catch (error) {
    console.error('Error deleting tournament:', error);
    return NextResponse.json(
      { error: 'Failed to delete tournament' },
      { status: 500 }
    );
  }
}
