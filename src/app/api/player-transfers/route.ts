import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('playerId');
    const tournamentId = searchParams.get('tournamentId');
    const teamId = searchParams.get('teamId');

    let whereClause: any = {};
    
    if (playerId) {
      whereClause.playerId = parseInt(playerId);
    }
    
    if (tournamentId) {
      whereClause.tournamentId = tournamentId;
    }
    
    if (teamId) {
      whereClause.OR = [
        { fromTeamId: parseInt(teamId) },
        { toTeamId: parseInt(teamId) }
      ];
    }

    const transfers = await prisma.playerTransfer.findMany({
      where: whereClause,
      include: {
        player: true,
        fromTeam: true,
        toTeam: true,
        tournament: true,
      },
      orderBy: { transferDate: 'desc' }
    });

    return NextResponse.json(transfers);

  } catch (error) {
    console.error('Error fetching transfers:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      playerId, 
      fromTeamId, 
      toTeamId, 
      tournamentId, 
      transferType, 
      auctionPrice, 
      reason 
    } = body;

    if (!playerId || !toTeamId || !transferType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    // Create transfer record
    const transfer = await prisma.playerTransfer.create({
      data: {
        playerId: parseInt(playerId),
        fromTeamId: fromTeamId ? parseInt(fromTeamId) : null,
        toTeamId: parseInt(toTeamId),
        tournamentId,
        transferType,
        auctionPrice: auctionPrice ? parseInt(auctionPrice) : null,
        reason,
      },
      include: {
        player: true,
        fromTeam: true,
        toTeam: true,
        tournament: true,
      }
    });

    // Update career history if tournament is specified
    if (tournamentId) {
      // End previous team association if exists
      if (fromTeamId) {
        await prisma.playerCareerHistory.updateMany({
          where: {
            playerId: parseInt(playerId),
            tournamentId,
            teamId: parseInt(fromTeamId),
            leftDate: null,
          },
          data: {
            leftDate: new Date(),
          }
        });
      }

      // Create new team association
      await prisma.playerCareerHistory.upsert({
        where: {
          playerId_tournamentId_teamId: {
            playerId: parseInt(playerId),
            tournamentId,
            teamId: parseInt(toTeamId),
          }
        },
        update: {
          joinedDate: new Date(),
          leftDate: null,
        },
        create: {
          playerId: parseInt(playerId),
          tournamentId,
          teamId: parseInt(toTeamId),
          joinedDate: new Date(),
        }
      });
    }

    return NextResponse.json(transfer);

  } catch (error) {
    console.error('Error creating transfer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Bulk transfer for auction/draft scenarios
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { transfers, tournamentId } = body;

    if (!transfers || !Array.isArray(transfers) || !tournamentId) {
      return NextResponse.json({ error: 'Invalid transfer data' }, { status: 400 });
    }

    const results = [];

    for (const transferData of transfers) {
      const { playerId, toTeamId, transferType, auctionPrice, reason } = transferData;

      // Create transfer record
      const transfer = await prisma.playerTransfer.create({
        data: {
          playerId: parseInt(playerId),
          toTeamId: parseInt(toTeamId),
          tournamentId,
          transferType,
          auctionPrice: auctionPrice ? parseInt(auctionPrice) : null,
          reason,
        },
        include: {
          player: true,
          toTeam: true,
          tournament: true,
        }
      });

      // Create career history entry
      await prisma.playerCareerHistory.upsert({
        where: {
          playerId_tournamentId_teamId: {
            playerId: parseInt(playerId),
            tournamentId,
            teamId: parseInt(toTeamId),
          }
        },
        update: {
          joinedDate: new Date(),
          leftDate: null,
        },
        create: {
          playerId: parseInt(playerId),
          tournamentId,
          teamId: parseInt(toTeamId),
          joinedDate: new Date(),
        }
      });

      results.push(transfer);
    }

    return NextResponse.json({ transfers: results, count: results.length });

  } catch (error) {
    console.error('Error processing bulk transfers:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}