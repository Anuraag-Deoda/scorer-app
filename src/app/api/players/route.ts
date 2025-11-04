import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const players = await prisma.player.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            playerStats: true,
            careerHistory: true,
            achievements: true,
            transfers: true,
          }
        }
      }
    });

    return NextResponse.json({ players });
  } catch (error) {
    console.error('Error fetching players:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { players: playersData } = body;

    if (!playersData || !Array.isArray(playersData)) {
      return NextResponse.json({ error: 'Invalid players data' }, { status: 400 });
    }

    // Create or update players
    const results = [];
    for (const playerData of playersData) {
      const { name, rating, role, bowlingStyle, battingStyle, nationality } = playerData;
      
      if (!name) continue;

      const player = await prisma.player.upsert({
        where: { name },
        update: {
          rating: rating || null,
          role: role || null,
          bowlingStyle: bowlingStyle || null,
          battingStyle: battingStyle || null,
          nationality: nationality || null,
        },
        create: {
          name,
          rating: rating || null,
          role: role || null,
          bowlingStyle: bowlingStyle || null,
          battingStyle: battingStyle || null,
          nationality: nationality || null,
        }
      });

      results.push(player);
    }

    return NextResponse.json({ players: results, count: results.length });
  } catch (error) {
    console.error('Error creating/updating players:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { playerId, ...updateData } = body;

    if (!playerId) {
      return NextResponse.json({ error: 'Player ID is required' }, { status: 400 });
    }

    const player = await prisma.player.update({
      where: { id: parseInt(playerId) },
      data: updateData,
    });

    return NextResponse.json({ player });
  } catch (error) {
    console.error('Error updating player:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const playerId = searchParams.get('playerId');

    if (!playerId) {
      return NextResponse.json({ error: 'Player ID is required' }, { status: 400 });
    }

    await prisma.player.delete({
      where: { id: parseInt(playerId) }
    });

    return NextResponse.json({ message: 'Player deleted successfully' });
  } catch (error) {
    console.error('Error deleting player:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}