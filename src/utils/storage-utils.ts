import type { Match, Team, Tournament } from "@/types";

/**
 * Utility to strip base64/logo fields from match data before localStorage
 * This prevents localStorage bloat and potential size limit issues
 */
export function stripBase64FieldsFromMatch(match: Match): Match {
  if (!match || !match.teams) return match;
  
  // Helper function to clean a single team
  const cleanTeam = (team: Team): Team => {
    const { logo, ...rest } = team;
    const cleanedTeam = {
      ...rest,
      ...(logo && typeof logo === "string" && !logo.startsWith("data:")
        ? { logo }
        : {}),
    } as Team;
    
    // Clean players if they have any logo/avatar fields
    if (cleanedTeam.players && Array.isArray(cleanedTeam.players)) {
      cleanedTeam.players = cleanedTeam.players.map((player: any) => {
        const { avatar, profilePicture, ...playerRest } = player;
        return {
          ...playerRest,
          ...(avatar && typeof avatar === "string" && !avatar.startsWith("data:")
            ? { avatar }
            : {}),
          ...(profilePicture && typeof profilePicture === "string" && !profilePicture.startsWith("data:")
            ? { profilePicture }
            : {}),
        };
      });
    }
    
    return cleanedTeam;
  };
  
  const cleanedMatch = {
    ...match,
    teams: match.teams.map(cleanTeam) as [Team, Team],
  };
  
  // Clean innings teams as well if they exist
  if (cleanedMatch.innings && Array.isArray(cleanedMatch.innings)) {
    cleanedMatch.innings = cleanedMatch.innings.map((innings: any) => ({
      ...innings,
      battingTeam: cleanTeam(innings.battingTeam),
      bowlingTeam: cleanTeam(innings.bowlingTeam),
    }));
  }
  
  // Clean super over innings if they exist
  if (cleanedMatch.superOver?.innings && Array.isArray(cleanedMatch.superOver.innings)) {
    cleanedMatch.superOver.innings = cleanedMatch.superOver.innings.map((innings: any) => ({
      ...innings,
      battingTeam: cleanTeam(innings.battingTeam),
      bowlingTeam: cleanTeam(innings.bowlingTeam),
    }));
  }
  
  console.log(`Cleaned match data size: ${JSON.stringify(cleanedMatch).length} characters`);
  return cleanedMatch;
}

/**
 * Utility to strip base64/logo fields from tournament data before sending to API
 */
export function stripBase64FieldsFromTournament(tournament: Tournament): Tournament {
  // Remove base64 from teams
  const cleanTeams = (tournament.teams || []).map((team: any) => {
    const { logo, ...rest } = team;
    // Only keep logo if it's a URL (not base64)
    return {
      ...rest,
      ...(logo && typeof logo === "string" && !logo.startsWith("data:")
        ? { logo }
        : {}),
    };
  });

  // Remove base64 from matches' teams if present
  const cleanMatches = (tournament.matches || []).map((match: any) => {
    // If match.matchData exists, clean its teams as well
    let cleanMatchData = match.matchData;
    if (match.matchData && Array.isArray(match.matchData.teams)) {
      cleanMatchData = {
        ...match.matchData,
        teams: match.matchData.teams.map((team: any) => {
          const { logo, ...rest } = team;
          return {
            ...rest,
            ...(logo && typeof logo === "string" && !logo.startsWith("data:")
              ? { logo }
              : {}),
          };
        }),
      };
    }
    return { ...match, matchData: cleanMatchData };
  });

  return {
    ...tournament,
    teams: cleanTeams,
    matches: cleanMatches,
  };
}