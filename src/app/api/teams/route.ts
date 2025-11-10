import { NextRequest, NextResponse } from 'next/server';
import { getAllTeamsWithStats, findOrCreateTeam } from '@/lib/team-utils';

export async function GET(request: NextRequest) {
  try {
    const teams = await getAllTeamsWithStats();
    return NextResponse.json(teams);
  } catch (error) {
    console.error('Error fetching teams:', error);
    return NextResponse.json(
      { error: 'Failed to fetch teams' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { name, logo, homeGround, foundedDate } = await request.json();

    if (!name) {
      return NextResponse.json(
        { error: 'Team name is required' },
        { status: 400 }
      );
    }

    // Use utility function to prevent duplicates
    const team = await findOrCreateTeam({
      name,
      logo,
      homeGround,
      foundedDate: foundedDate ? new Date(foundedDate) : undefined,
    });

    return NextResponse.json(team);
  } catch (error) {
    console.error('Error creating team:', error);
    return NextResponse.json(
      { error: 'Failed to create team' },
      { status: 500 }
    );
  }
}