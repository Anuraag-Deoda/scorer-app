import type { Tournament, TournamentTeam } from '@/types';

export function debugTournamentTeams(tournament: Tournament) {
  console.log('=== Tournament Debug Info ===');
  console.log('Tournament ID:', tournament.id);
  console.log('Tournament Name:', tournament.name);
  console.log('Total Teams:', tournament.teams.length);
  
  tournament.teams.forEach((team, index) => {
    console.log(`Team ${index + 1}:`, {
      id: team.id,
      name: team.name,
      playerCount: team.players?.length || 0,
      players: team.players?.slice(0, 3) // Show first 3 players
    });
  });
  
  console.log('Recent Matches:');
  tournament.matches.slice(-3).forEach((match, index) => {
    console.log(`Match ${index + 1}:`, {
      id: match.id,
      team1Id: match.team1Id,
      team1Name: match.team1Name,
      team2Id: match.team2Id,
      team2Name: match.team2Name,
      status: match.status
    });
  });
  
  console.log('=== End Debug Info ===');
}

export function validateTeamData(team: TournamentTeam): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  if (!team.id && team.id !== 0) {
    issues.push('Team has no ID');
  }
  
  if (!team.name || team.name.trim() === '') {
    issues.push('Team has no name');
  }
  
  if (!team.players || !Array.isArray(team.players)) {
    issues.push('Team has no players array');
  } else if (team.players.length === 0) {
    issues.push('Team has no players');
  } else if (team.players.length < 11) {
    issues.push(`Team has only ${team.players.length} players (need 11)`);
  }
  
  return {
    valid: issues.length === 0,
    issues
  };
}