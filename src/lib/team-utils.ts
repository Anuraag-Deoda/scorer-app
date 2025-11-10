import { prisma } from '@/lib/prisma';

export interface TeamData {
  name: string;
  logo?: string;
  homeGround?: string;
  foundedDate?: Date;
}

/**
 * Find or create a team by name (case-insensitive)
 * This prevents duplicate team creation
 */
export async function findOrCreateTeam(teamData: TeamData) {
  // First, try to find existing team by exact name (SQLite doesn't support `mode: 'insensitive'`)
  let team = await prisma.team.findFirst({
    where: {
      name: teamData.name.trim(),
    },
  });

  // Fallback: do a case-insensitive match in application code using normalized names
  if (!team) {
    const normalizedInput = normalizeTeamName(teamData.name);
    const existingTeams = await prisma.team.findMany();
    team = existingTeams.find(t => normalizeTeamName(t.name) === normalizedInput) ?? null;
  }

  if (team) {
    // Update existing team with any new data that's better than what we have
    const updateData: Partial<TeamData> = {};
    
    if (teamData.logo && !team.logo) {
      updateData.logo = teamData.logo;
    }
    if (teamData.homeGround && !team.homeGround) {
      updateData.homeGround = teamData.homeGround;
    }
    if (teamData.foundedDate && !team.foundedDate) {
      updateData.foundedDate = teamData.foundedDate;
    }

    if (Object.keys(updateData).length > 0) {
      team = await prisma.team.update({
        where: { id: team.id },
        data: updateData,
      });
      console.log(`Updated existing team "${team.name}" (ID: ${team.id}) with new data`);
    } else {
      console.log(`Using existing team "${team.name}" (ID: ${team.id})`);
    }
  } else {
    // Create new team
    team = await prisma.team.create({
      data: {
        name: teamData.name.trim(),
        logo: teamData.logo,
        homeGround: teamData.homeGround,
        foundedDate: teamData.foundedDate,
      },
    });
    console.log(`Created new team "${team.name}" (ID: ${team.id})`);
  }

  return team;
}

/**
 * Get all teams with their basic statistics
 */
export async function getAllTeamsWithStats() {
  try {
    const teams = await prisma.team.findMany({
      include: {
        teamHistory: true,
        tournamentTeams: {
          include: {
            tournament: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    });

    return teams.map(team => ({
      id: team.id,
      name: team.name,
      logo: team.logo,
      homeGround: team.homeGround,
      foundedDate: team.foundedDate,
      totalTournaments: team.tournamentTeams?.length || 0,
      totalMatches: team.teamHistory?.totalMatches || 0,
      winPercentage: team.teamHistory?.winPercentage || 0,
      averageNetRunRate: team.teamHistory?.averageNetRunRate || 0,
      tournamentsWon: team.teamHistory?.tournamentsWon || 0,
      lastTournament: team.teamHistory?.lastTournament,
    }));
  } catch (error) {
    console.error('Error in getAllTeamsWithStats:', error);
    
    // Fallback: get teams without relations if there's an issue
    const teams = await prisma.team.findMany({
      orderBy: {
        name: 'asc'
      }
    });

    return teams.map(team => ({
      id: team.id,
      name: team.name,
      logo: team.logo,
      homeGround: team.homeGround,
      foundedDate: team.foundedDate,
      totalTournaments: 0,
      totalMatches: 0,
      winPercentage: 0,
      averageNetRunRate: 0,
      tournamentsWon: 0,
      lastTournament: undefined,
    }));
  }
}

/**
 * Check for potential duplicate teams and suggest consolidation
 */
export async function findPotentialDuplicates() {
  const teams = await prisma.team.findMany({
    orderBy: { name: 'asc' }
  });

  const duplicateGroups: { [key: string]: typeof teams } = {};
  
  for (const team of teams) {
    const normalizedName = team.name.toLowerCase().trim();
    if (!duplicateGroups[normalizedName]) {
      duplicateGroups[normalizedName] = [];
    }
    duplicateGroups[normalizedName].push(team);
  }

  // Return only groups with more than one team
  return Object.entries(duplicateGroups)
    .filter(([_, teams]) => teams.length > 1)
    .map(([normalizedName, teams]) => ({
      normalizedName,
      teams,
      count: teams.length
    }));
}

/**
 * Normalize team name for consistent comparison
 */
export function normalizeTeamName(name: string): string {
  return name.trim().toLowerCase()
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .replace(/[^\w\s]/g, '') // Remove special characters except spaces
    .trim();
}

/**
 * Suggest team name corrections based on existing teams
 */
export async function suggestTeamNameCorrections(inputName: string) {
  const normalizedInput = normalizeTeamName(inputName);
  const existingTeams = await prisma.team.findMany({
    select: { id: true, name: true }
  });

  const suggestions = existingTeams
    .map(team => ({
      ...team,
      similarity: calculateSimilarity(normalizedInput, normalizeTeamName(team.name))
    }))
    .filter(team => team.similarity > 0.7) // 70% similarity threshold
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5); // Top 5 suggestions

  return suggestions;
}

/**
 * Calculate string similarity using Levenshtein distance
 */
function calculateSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  if (longer.length === 0) return 1.0;
  
  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix = Array(str2.length + 1).fill(null).map(() => Array(str1.length + 1).fill(null));
  
  for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
  for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;
  
  for (let j = 1; j <= str2.length; j++) {
    for (let i = 1; i <= str1.length; i++) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1, // deletion
        matrix[j - 1][i] + 1, // insertion
        matrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }
  
  return matrix[str2.length][str1.length];
}