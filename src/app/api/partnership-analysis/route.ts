import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const tournamentId = searchParams.get('tournamentId');
    const playerId = searchParams.get('playerId');

    if (!tournamentId) {
      return NextResponse.json({ error: 'Tournament ID is required' }, { status: 400 });
    }

    // Get tournament matches with match data
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: {
        matches: {
          where: {
            status: 'finished',
            matchData: { not: null }
          }
        }
      }
    });

    if (!tournament) {
      return NextResponse.json({ error: 'Tournament not found' }, { status: 404 });
    }

    // Calculate partnerships from match data
    const partnerships = calculatePartnerships(tournament);
    
    // If playerId is provided, filter partnerships for that player
    let filteredPartnerships = partnerships;
    if (playerId) {
      filteredPartnerships = partnerships.filter(p => 
        p.player1Id === parseInt(playerId) || p.player2Id === parseInt(playerId)
      );
    }

    // Sort by runs and get top partnerships
    const topPartnerships = filteredPartnerships
      .sort((a, b) => b.runs - a.runs)
      .slice(0, 20);

    // Calculate partnership chemistry (players who have batted together multiple times)
    const partnershipChemistry = calculatePartnershipChemistry(partnerships);

    // Get partnership success rates by phase
    const phaseAnalysis = calculatePhaseAnalysis(partnerships);

    return NextResponse.json({
      tournament: {
        id: tournament.id,
        name: tournament.name
      },
      topPartnerships,
      partnershipChemistry: partnershipChemistry.slice(0, 10),
      phaseAnalysis,
      totalPartnerships: partnerships.length,
      averagePartnership: partnerships.length > 0 ? 
        partnerships.reduce((sum, p) => sum + p.runs, 0) / partnerships.length : 0
    });

  } catch (error) {
    console.error('Error fetching partnership analysis:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function calculatePartnerships(tournament: any) {
  const partnerships: any[] = [];

  tournament.matches.forEach((match: any) => {
    if (!match.matchData?.innings) return;

    match.matchData.innings.forEach((innings: any, inningsIndex: number) => {
      if (!innings.timeline || !innings.battingTeam) return;

      let currentPartnership = {
        batsman1: -1,
        batsman2: -1,
        player1Runs: 0,
        player2Runs: 0,
        player1Balls: 0,
        player2Balls: 0,
        runs: 0,
        balls: 0,
        wicketNumber: 1,
        startOver: 0
      };

      // Track batting order
      const battingOrder = new Map();
      let currentPosition = 1;

      innings.timeline.forEach((ball: any, ballIndex: number) => {
        // Track batting positions
        if (!battingOrder.has(ball.batsmanId)) {
          battingOrder.set(ball.batsmanId, currentPosition++);
        }

        // Check if this is a new partnership
        if (
          currentPartnership.batsman1 !== ball.batsmanId &&
          currentPartnership.batsman2 !== ball.batsmanId
        ) {
          // Save previous partnership if it had runs
          if (currentPartnership.runs > 0 && currentPartnership.batsman1 !== -1 && currentPartnership.batsman2 !== -1) {
            const player1 = innings.battingTeam.players.find((p: any) => p.id === currentPartnership.batsman1);
            const player2 = innings.battingTeam.players.find((p: any) => p.id === currentPartnership.batsman2);

            if (player1 && player2) {
              const overNumber = Math.floor(currentPartnership.balls / 6);
              let phase = 'middle';
              if (overNumber < 6) phase = 'powerplay';
              else if (overNumber >= tournament.oversPerInnings - 4) phase = 'death';

              partnerships.push({
                player1Id: player1.id,
                player2Id: player2.id,
                player1Name: player1.name,
                player2Name: player2.name,
                player1Runs: currentPartnership.player1Runs,
                player2Runs: currentPartnership.player2Runs,
                player1Balls: currentPartnership.player1Balls,
                player2Balls: currentPartnership.player2Balls,
                runs: currentPartnership.runs,
                balls: currentPartnership.balls,
                strikeRate: currentPartnership.balls > 0 ? (currentPartnership.runs / currentPartnership.balls) * 100 : 0,
                player1Position: battingOrder.get(currentPartnership.batsman1) || 0,
                player2Position: battingOrder.get(currentPartnership.batsman2) || 0,
                phase,
                wicketNumber: currentPartnership.wicketNumber,
                matchNumber: match.matchNumber,
                teamName: innings.battingTeam.name,
                venue: match.venue,
                matchDate: match.completedDate || match.scheduledDate
              });
            }
          }

          // Start new partnership
          currentPartnership = {
            batsman1: ball.batsmanId,
            batsman2: currentPartnership.batsman1 === -1 ? 
              (currentPartnership.batsman2 === -1 ? -1 : currentPartnership.batsman2) :
              currentPartnership.batsman1,
            player1Runs: 0,
            player2Runs: 0,
            player1Balls: 0,
            player2Balls: 0,
            runs: 0,
            balls: 0,
            wicketNumber: currentPartnership.wicketNumber + (ball.event?.includes('wicket') ? 1 : 0),
            startOver: Math.floor(ballIndex / 6)
          };
        }

        // Update current partnership
        currentPartnership.runs += ball.runs || 0;
        currentPartnership.balls++;

        if (ball.batsmanId === currentPartnership.batsman1) {
          currentPartnership.player1Runs += ball.runs || 0;
          currentPartnership.player1Balls++;
        } else if (ball.batsmanId === currentPartnership.batsman2) {
          currentPartnership.player2Runs += ball.runs || 0;
          currentPartnership.player2Balls++;
        }
      });

      // Save final partnership
      if (currentPartnership.runs > 0 && currentPartnership.batsman1 !== -1 && currentPartnership.batsman2 !== -1) {
        const player1 = innings.battingTeam.players.find((p: any) => p.id === currentPartnership.batsman1);
        const player2 = innings.battingTeam.players.find((p: any) => p.id === currentPartnership.batsman2);

        if (player1 && player2) {
          const overNumber = Math.floor(currentPartnership.balls / 6);
          let phase = 'middle';
          if (overNumber < 6) phase = 'powerplay';
          else if (overNumber >= tournament.oversPerInnings - 4) phase = 'death';

          partnerships.push({
            player1Id: player1.id,
            player2Id: player2.id,
            player1Name: player1.name,
            player2Name: player2.name,
            player1Runs: currentPartnership.player1Runs,
            player2Runs: currentPartnership.player2Runs,
            player1Balls: currentPartnership.player1Balls,
            player2Balls: currentPartnership.player2Balls,
            runs: currentPartnership.runs,
            balls: currentPartnership.balls,
            strikeRate: currentPartnership.balls > 0 ? (currentPartnership.runs / currentPartnership.balls) * 100 : 0,
            player1Position: battingOrder.get(currentPartnership.batsman1) || 0,
            player2Position: battingOrder.get(currentPartnership.batsman2) || 0,
            phase,
            wicketNumber: currentPartnership.wicketNumber,
            matchNumber: match.matchNumber,
            teamName: innings.battingTeam.name,
            venue: match.venue,
            matchDate: match.completedDate || match.scheduledDate
          });
        }
      }
    });
  });

  return partnerships;
}

function calculatePartnershipChemistry(partnerships: any[]) {
  const chemistryMap = new Map();

  partnerships.forEach(partnership => {
    const key = `${Math.min(partnership.player1Id, partnership.player2Id)}-${Math.max(partnership.player1Id, partnership.player2Id)}`;
    
    if (!chemistryMap.has(key)) {
      chemistryMap.set(key, {
        player1Id: Math.min(partnership.player1Id, partnership.player2Id),
        player2Id: Math.max(partnership.player1Id, partnership.player2Id),
        player1Name: partnership.player1Id < partnership.player2Id ? partnership.player1Name : partnership.player2Name,
        player2Name: partnership.player1Id < partnership.player2Id ? partnership.player2Name : partnership.player1Name,
        partnerships: 0,
        totalRuns: 0,
        totalBalls: 0,
        highestPartnership: 0,
        successfulPartnerships: 0 // partnerships > 30 runs
      });
    }

    const chemistry = chemistryMap.get(key);
    chemistry.partnerships++;
    chemistry.totalRuns += partnership.runs;
    chemistry.totalBalls += partnership.balls;
    chemistry.highestPartnership = Math.max(chemistry.highestPartnership, partnership.runs);
    if (partnership.runs >= 30) chemistry.successfulPartnerships++;
  });

  return Array.from(chemistryMap.values())
    .map(chemistry => ({
      ...chemistry,
      averagePartnership: chemistry.totalRuns / chemistry.partnerships,
      strikeRate: chemistry.totalBalls > 0 ? (chemistry.totalRuns / chemistry.totalBalls) * 100 : 0,
      successRate: (chemistry.successfulPartnerships / chemistry.partnerships) * 100
    }))
    .filter(chemistry => chemistry.partnerships >= 2) // Only pairs who batted together multiple times
    .sort((a, b) => b.averagePartnership - a.averagePartnership);
}

function calculatePhaseAnalysis(partnerships: any[]) {
  const phases = ['powerplay', 'middle', 'death'];
  const analysis: any = {};

  phases.forEach(phase => {
    const phasePartnerships = partnerships.filter(p => p.phase === phase);
    
    analysis[phase] = {
      totalPartnerships: phasePartnerships.length,
      totalRuns: phasePartnerships.reduce((sum, p) => sum + p.runs, 0),
      averageRuns: phasePartnerships.length > 0 ? 
        phasePartnerships.reduce((sum, p) => sum + p.runs, 0) / phasePartnerships.length : 0,
      averageStrikeRate: phasePartnerships.length > 0 ?
        phasePartnerships.reduce((sum, p) => sum + p.strikeRate, 0) / phasePartnerships.length : 0,
      highestPartnership: phasePartnerships.length > 0 ? 
        Math.max(...phasePartnerships.map(p => p.runs)) : 0
    };
  });

  return analysis;
}