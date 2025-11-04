import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const teams = await prisma.team.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: {
          select: {
            teamPlayers: true,
            tournamentTeams: true,
            careerHistory: true,
          }
        }
      }
    });

    return NextResponse.json({ teams });
  } catch (error) {
    console.error('Error fetching teams:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { teams: teamsData } = body;

    if (!teamsData || !Array.isArray(teamsData)) {
      return NextResponse.json({ error: 'Invalid teams data' }, { status: 400 });
    }

    // Create or update teams
    const results = [];
    for (const teamData of teamsData) {
      const { name, logo, homeGround, foundedDate } = teamData;
      
      if (!name) continue;

      const team = await prisma.team.upsert({
        where: { name },
        update: {
          logo: logo || null,
          homeGround: homeGround || null,
          foundedDate: foundedDate ? new Date(foundedDate) : null,
        },
        create: {
          name,
          logo: logo || null,
          homeGround: homeGround || null,
          foundedDate: foundedDate ? new Date(foundedDate) : null,
        }
      });

      results.push(team);
    }

    return NextResponse.json({ teams: results, count: results.length });
  } catch (error) {
    console.error('Error creating/updating teams:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { teamId, ...updateData } = body;

    if (!teamId) {
      return NextResponse.json({ error: 'Team ID is required' }, { status: 400 });
    }

    const team = await prisma.team.update({
      where: { id: parseInt(teamId) },
      data: updateData,
    });

    return NextResponse.json({ team });
  } catch (error) {
    console.error('Error updating team:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const teamId = searchParams.get('teamId');

    if (!teamId) {
      return NextResponse.json({ error: 'Team ID is required' }, { status: 400 });
    }

    await prisma.team.delete({
      where: { id: parseInt(teamId) }
    });

    return NextResponse.json({ message: 'Team deleted successfully' });
  } catch (error) {
    console.error('Error deleting team:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}