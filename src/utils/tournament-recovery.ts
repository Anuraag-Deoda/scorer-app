import type { Tournament, TournamentTeam, TournamentMatch, Match } from '@/types';
import { DEFAULT_PLAYERS } from '@/data/default-players';

/**
 * Extract team information from completed matches
 */
export function extractTeamsFromMatches(tournament: Tournament): TournamentTeam[] {
  console.log('Extracting teams from completed matches...');
  
  const teamMap = new Map<number, { id: number; name: string; players: Set<number | string> }>();
  
  // Process all completed matches to extract team and player data
  tournament.matches.forEach((match, matchIndex) => {
    if (match.status === 'finished' && match.matchData) {
      console.log(`Processing match ${matchIndex + 1}: ${match.team1Name} vs ${match.team2Name}`);
      
      const matchData = match.matchData;
      
      // Extract team 1 data
      if (!teamMap.has(match.team1Id)) {
        teamMap.set(match.team1Id, {
          id: match.team1Id,
          name: match.team1Name || `Team ${match.team1Id}`,
          players: new Set()
        });
      }
      
      // Extract team 2 data
      if (!teamMap.has(match.team2Id)) {
        teamMap.set(match.team2Id, {
          id: match.team2Id,
          name: match.team2Name || `Team ${match.team2Id}`,
          players: new Set()
        });
      }
      
      // Extract players from match data
      if (matchData.teams && matchData.teams.length >= 2) {
        // Team 1 players
        const team1Data = teamMap.get(match.team1Id)!;
        matchData.teams[0].players.forEach(player => {
          team1Data.players.add(player.id);
        });
        
        // Team 2 players
        const team2Data = teamMap.get(match.team2Id)!;
        matchData.teams[1].players.forEach(player => {
          team2Data.players.add(player.id);
        });
      }
    }
  });
  
  // Convert to TournamentTeam format
  const recoveredTeams: TournamentTeam[] = Array.from(teamMap.values()).map(teamData => {
    const players = Array.from(teamData.players);
    
    // Ensure we have at least 11 players
    if (players.length < 11) {
      console.log(`Team ${teamData.name} has only ${players.length} players, adding defaults`);
      
      // Get unused default players
      const usedPlayerIds = new Set(players.filter(p => typeof p === 'number'));
      const availableDefaults = DEFAULT_PLAYERS.filter(p => !usedPlayerIds.has(p.id));
      
      // Add players until we have 11
      while (players.length < 11 && availableDefaults.length > 0) {
        const playerToAdd = availableDefaults.shift()!;
        players.push(playerToAdd.id);
        console.log(`Added default player: ${playerToAdd.name} to ${teamData.name}`);
      }
    }
    
    return {
      id: teamData.id,
      name: teamData.name,
      players: players,
      captain: players[0], // First player as captain
      retainedPlayer: players[1], // Second player as retained
      purse: 100, // Default purse
      logo: undefined
    };
  });
  
  console.log(`Recovered ${recoveredTeams.length} teams from match history`);
  return recoveredTeams;
}

/**
 * Merge existing teams with recovered teams, prioritizing existing data
 */
export function mergeTeamData(existingTeams: TournamentTeam[], recoveredTeams: TournamentTeam[]): TournamentTeam[] {
  console.log('Merging existing and recovered team data...');
  
  const mergedTeams: TournamentTeam[] = [];
  const processedIds = new Set<number>();
  
  // First, add all existing teams that have valid data
  existingTeams.forEach(team => {
    if (team.players && team.players.length >= 11) {
      mergedTeams.push(team);
      processedIds.add(team.id);
      console.log(`Kept existing team: ${team.name} (${team.players.length} players)`);
    } else {
      console.log(`Existing team ${team.name} has insufficient players: ${team.players?.length || 0}`);
    }
  });
  
  // Then, add recovered teams for missing IDs
  recoveredTeams.forEach(recoveredTeam => {
    if (!processedIds.has(recoveredTeam.id)) {
      // Check if we have an existing team with the same name but different ID
      const existingByName = existingTeams.find(t => 
        t.name.toLowerCase() === recoveredTeam.name.toLowerCase() && 
        !processedIds.has(t.id)
      );
      
      if (existingByName) {
        // Merge the data, keeping the recovered team's ID but existing team's other data
        const mergedTeam: TournamentTeam = {
          ...existingByName,
          id: recoveredTeam.id, // Use the ID from match data
          players: recoveredTeam.players.length >= 11 ? recoveredTeam.players : existingByName.players
        };
        mergedTeams.push(mergedTeam);
        processedIds.add(recoveredTeam.id);
        processedIds.add(existingByName.id);
        console.log(`Merged team data: ${mergedTeam.name} (ID: ${recoveredTeam.id})`);
      } else {
        // Add the recovered team as-is
        mergedTeams.push(recoveredTeam);
        processedIds.add(recoveredTeam.id);
        console.log(`Added recovered team: ${recoveredTeam.name} (${recoveredTeam.players.length} players)`);
      }
    }
  });
  
  console.log(`Final merged teams: ${mergedTeams.length}`);
  return mergedTeams;
}

/**
 * Recover tournament data by extracting teams from match history
 */
export function recoverTournamentData(tournament: Tournament): Tournament {
  console.log(`Recovering tournament data for: ${tournament.name}`);
  
  // Extract teams from completed matches
  const recoveredTeams = extractTeamsFromMatches(tournament);
  
  // Merge with existing teams
  const mergedTeams = mergeTeamData(tournament.teams, recoveredTeams);
  
  // Return updated tournament
  const recoveredTournament: Tournament = {
    ...tournament,
    teams: mergedTeams
  };
  
  console.log(`Tournament recovery complete. Teams: ${mergedTeams.length}`);
  return recoveredTournament;
}

/**
 * Validate that all matches have valid team references
 */
export function validateMatchTeamReferences(tournament: Tournament): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  const teamIds = new Set(tournament.teams.map(t => t.id));
  
  tournament.matches.forEach((match, index) => {
    if (!teamIds.has(match.team1Id)) {
      issues.push(`Match ${index + 1}: Team 1 ID ${match.team1Id} (${match.team1Name}) not found in teams`);
    }
    if (!teamIds.has(match.team2Id)) {
      issues.push(`Match ${index + 1}: Team 2 ID ${match.team2Id} (${match.team2Name}) not found in teams`);
    }
  });
  
  return {
    valid: issues.length === 0,
    issues
  };
}/**
 * G
et a summary of tournament health
 */
export function getTournamentHealthSummary(tournament: Tournament): {
  totalTeams: number;
  teamsWithSufficientPlayers: number;
  completedMatches: number;
  teamReferences: { valid: boolean; issues: string[] };
  recommendations: string[];
} {
  const teamReferences = validateMatchTeamReferences(tournament);
  const teamsWithSufficientPlayers = tournament.teams.filter(t => t.players && t.players.length >= 11).length;
  const completedMatches = tournament.matches.filter(m => m.status === 'finished').length;
  
  const recommendations: string[] = [];
  
  if (!teamReferences.valid) {
    recommendations.push("Use 'Recover from Matches' to restore missing teams from match history");
  }
  
  if (teamsWithSufficientPlayers < tournament.teams.length) {
    recommendations.push("Use 'Repair Data' to ensure all teams have 11 players");
  }
  
  if (completedMatches === 0) {
    recommendations.push("No completed matches found - recovery may not be possible");
  }
  
  return {
    totalTeams: tournament.teams.length,
    teamsWithSufficientPlayers,
    completedMatches,
    teamReferences,
    recommendations
  };
}

/**
 * Global recovery function for browser console use
 */
declare global {
  interface Window {
    recoverTournament: (tournament: Tournament) => Tournament;
    repairTournament: (tournament: Tournament) => Tournament;
  }
}

// Make functions available globally for console use
if (typeof window !== 'undefined') {
  window.recoverTournament = recoverTournamentData;
  window.repairTournament = (tournament: Tournament) => {
    const recovered = recoverTournamentData(tournament);
    return repairTournamentData(recovered);
  };
}