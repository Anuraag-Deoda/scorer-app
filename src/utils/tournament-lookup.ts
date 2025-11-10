import { DEFAULT_PLAYERS } from '@/data/default-players';
import type { TournamentTeam, Player, Tournament } from '@/types';

/**
 * Robust team lookup that tries ID first, then falls back to name matching
 */
export function findTeamByIdOrName(
  teams: TournamentTeam[], 
  teamId: number | string, 
  teamName?: string
): TournamentTeam | undefined {
  console.log('findTeamByIdOrName called with:', { teamId, teamName, availableTeams: teams.map(t => ({ id: t.id, name: t.name })) });
  
  // First try to find by ID
  let team = teams.find((t) => t.id === teamId);
  console.log('Found by ID:', team?.name);
  
  // If not found by ID and we have a name, try to find by name
  if (!team && teamName) {
    team = teams.find((t) => t.name.toLowerCase() === teamName.toLowerCase());
    console.log('Found by name:', team?.name);
  }
  
  // If still not found and teamId is a string, treat it as a name
  if (!team && typeof teamId === 'string') {
    team = teams.find((t) => t.name.toLowerCase() === teamId.toLowerCase());
    console.log('Found by teamId as name:', team?.name);
  }
  
  return team;
}

/**
 * Robust player lookup that tries ID first, then falls back to name matching
 */
export function findPlayerByIdOrName(
  playerIdOrName: number | string
): { id: number; name: string } | undefined {
  // First try to find by ID
  let defaultPlayer = DEFAULT_PLAYERS.find((p) => p.id === playerIdOrName);
  
  // If not found by ID and it's a string, try to find by name (case-insensitive)
  if (!defaultPlayer && typeof playerIdOrName === 'string') {
    defaultPlayer = DEFAULT_PLAYERS.find((p) => 
      p.name.toLowerCase() === playerIdOrName.toLowerCase()
    );
  }
  
  // If still not found by exact name, try partial match
  if (!defaultPlayer && typeof playerIdOrName === 'string') {
    defaultPlayer = DEFAULT_PLAYERS.find((p) => 
      p.name.toLowerCase().includes(playerIdOrName.toLowerCase()) ||
      playerIdOrName.toLowerCase().includes(p.name.toLowerCase())
    );
  }
  
  return defaultPlayer;
}

/**
 * Create match players with robust lookup
 */
export function createMatchPlayersFromTeam(team: TournamentTeam): Player[] {
  console.log(`Creating match players for team: ${team.name}`, {
    originalPlayerCount: team.players.length,
    players: team.players
  });

  const matchPlayers = team.players.map((playerIdOrName, index) => {
    console.log(`Processing player ${index + 1}:`, playerIdOrName);
    
    const defaultPlayer = findPlayerByIdOrName(playerIdOrName);
    
    // Use the found player's ID and name, or create a fallback
    const playerId = defaultPlayer?.id || (typeof playerIdOrName === 'number' ? playerIdOrName : Math.floor(Math.random() * 10000));
    const playerName = defaultPlayer?.name || (typeof playerIdOrName === 'string' ? playerIdOrName : "Unknown Player");
    
    console.log(`Player ${index + 1} resolved:`, { originalId: playerIdOrName, resolvedId: playerId, resolvedName: playerName });
    
    return {
      id: playerId,
      name: playerName,
      rating: 75, // Default rating
      isSubstitute: false,
      isImpactPlayer: false,
      batting: {
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        status: "not out" as const,
        strikeRate: 0,
      },
      bowling: {
        ballsBowled: 0,
        runsConceded: 0,
        maidens: 0,
        wickets: 0,
        economyRate: 0,
      },
    };
  });

  console.log(`Team ${team.name} final player count: ${matchPlayers.length}`);
  return matchPlayers;
}

/**
 * Repair team data by ensuring all players exist and team has 11 players
 */
export function repairTeamData(team: TournamentTeam): TournamentTeam {
  console.log(`Repairing team data for: ${team.name}`);
  // Preserve the tournament’s own roster exactly; just drop obviously invalid entries.
  const filtered = (team.players || []).filter((p: any) =>
    typeof p === 'number' || (typeof p === 'object' && typeof p.id === 'number')
  );
  return {
    ...team,
    players: filtered as any,
  };
}

/**
 * Enhanced team lookup for tournament matches
 */
export function findTeamForMatch(
  teams: TournamentTeam[], 
  teamId: number, 
  teamName?: string
): TournamentTeam | null {
  const team = findTeamByIdOrName(teams, teamId, teamName);
  
  if (!team) {
    console.warn(`Team not found: ID=${teamId}, Name=${teamName}`);
    return null;
  }
  
  // If no players, return as-is (UI/flows can decide what to do)
  if (!team.players || team.players.length === 0) {
    console.warn(`Team ${team.name} has no players: ${team.players?.length || 0}`);
    return team;
  }
  
  // Preserve roster; do not add defaults
  const preservedTeam = repairTeamData(team);
  
  return preservedTeam;
}
/*
*
 * Repair entire tournament data to ensure all teams have valid players
 */
export function repairTournamentData(tournament: Tournament): Tournament {
  console.log(`Repairing tournament data for: ${tournament.name}`);
  
  const repairedTeams = tournament.teams.map(team => repairTeamData(team));
  
  return {
    ...tournament,
    teams: repairedTeams
  };
}