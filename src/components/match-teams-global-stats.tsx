"use client";

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trophy, Target, Zap, Users, Search, X, BarChart3, Medal, Crown } from 'lucide-react';
import type { Team, PlayerStats } from '@/types';

interface GlobalPlayerStat {
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;
  matches: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  wickets: number;
  ballsBowled: number;
  runsConceded: number;
  maidens: number;
  average: number;
  strikeRate: number;
  economyRate: number;
}

interface MatchTeamsGlobalStatsProps {
  onClose: () => void;
  team1: Team;
  team2: Team;
  playerStats: PlayerStats[];
}

export default function MatchTeamsGlobalStats({ 
  onClose, 
  team1, 
  team2,
  playerStats
}: MatchTeamsGlobalStatsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'runs' | 'wickets' | 'matches' | 'strikeRate'>('runs');

  // Calculate tournament-level stats for players from the two teams
  const calculateTeamsTournamentStats = (): GlobalPlayerStat[] => {
    const tournamentStats: GlobalPlayerStat[] = [];

    // Get all player IDs from both teams
    const allMatchPlayerIds = new Set([
      ...team1.players.map(p => p.id),
      ...team2.players.map(p => p.id)
    ]);

    // Filter playerStats to only include players from the current match teams
    const relevantPlayerStats = playerStats.filter(stat => 
      allMatchPlayerIds.has(stat.playerId)
    );

    relevantPlayerStats.forEach(stat => {
      // Determine team assignment by checking which team has this player
      let teamName = '';
      let teamId = 0;
      
      const team1Player = team1.players.find(p => p.id === stat.playerId);
      const team2Player = team2.players.find(p => p.id === stat.playerId);
      
      if (team1Player) {
        teamName = team1.name;
        teamId = team1.id;
      } else if (team2Player) {
        teamName = team2.name;
        teamId = team2.id;
      } else {
        return; // Skip this player if not found in either team
      }
      
      tournamentStats.push({
        playerId: stat.playerId,
        playerName: stat.playerName,
        teamId: teamId,
        teamName: teamName,
        matches: stat.matches,
        runs: stat.runs,
        ballsFaced: stat.ballsFaced,
        fours: stat.fours,
        sixes: stat.sixes,
        wickets: stat.wickets,
        ballsBowled: stat.ballsBowled,
        runsConceded: stat.runsConceded,
        maidens: stat.maidens,
        average: stat.wickets > 0 ? stat.runsConceded / stat.wickets : 0,
        strikeRate: stat.ballsFaced > 0 ? (stat.runs / stat.ballsFaced) * 100 : 0,
        economyRate: stat.ballsBowled > 0 ? (stat.runsConceded / stat.ballsBowled) * 6 : 0,
      });
    });

    return tournamentStats;
  };

  const tournamentStats = calculateTeamsTournamentStats();

  const getSortedPlayers = () => {
    const filtered = tournamentStats.filter((p: GlobalPlayerStat) => 
      p.playerName.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return filtered.sort((a: GlobalPlayerStat, b: GlobalPlayerStat) => {
      switch (sortBy) {
        case 'runs': return b.runs - a.runs;
        case 'wickets': return b.wickets - a.wickets;
        case 'matches': return b.matches - a.matches;
        case 'strikeRate': return b.strikeRate - a.strikeRate;
        default: return 0;
      }
    });
  };

  const sortedPlayers = getSortedPlayers();

  const getTopPerformers = () => {
    const topRuns = [...tournamentStats].sort((a, b) => b.runs - a.runs).slice(0, 3);
    const topWickets = [...tournamentStats].sort((a, b) => b.wickets - a.wickets).slice(0, 3);
    const topStrikeRate = [...tournamentStats].filter(p => p.ballsFaced >= 20).sort((a, b) => b.strikeRate - a.strikeRate).slice(0, 3);
    
    return { topRuns, topWickets, topStrikeRate };
  };

  const { topRuns, topWickets, topStrikeRate } = getTopPerformers();

  const team1Players = sortedPlayers.filter((p: GlobalPlayerStat) => p.teamName === team1.name);
  const team2Players = sortedPlayers.filter((p: GlobalPlayerStat) => p.teamName === team2.name);

  const hasData = tournamentStats.length > 0 && tournamentStats.some(p => p.matches > 0);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl shadow-2xl max-w-7xl w-full max-h-[95vh] overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="relative bg-gradient-to-r from-blue-600 to-purple-600 p-8 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <BarChart3 className="w-8 h-8" />
                </div>
                Tournament Team Performance
              </h1>
              <p className="text-xl text-white/90">
                {hasData ? (
                  `Tournament-level statistics for ${team1.name} vs ${team2.name} players`
                ) : (
                  'Awaiting match data to display tournament team statistics'
                )}
              </p>
            </div>
            <Button
              onClick={onClose}
              size="lg"
              className="bg-white/80 hover:bg-white text-gray-800 px-6 py-3 rounded-xl backdrop-blur-sm transition-all duration-200"
            >
              <X className="w-5 h-5 mr-2" />
              Close
            </Button>
          </div>
        </div>

        <div className="p-8 overflow-y-auto max-h-[calc(95vh-200px)] bg-gray-50">
          {!hasData ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-24 h-24 bg-blue-100 rounded-3xl flex items-center justify-center mb-6 shadow-lg">
                <BarChart3 className="w-12 h-12 text-blue-600" />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-3">
                Global Team Stats Ready!
              </h3>
              <p className="text-gray-600 text-lg max-w-md">
                Complete matches across tournaments to see comprehensive analytics for {team1.name} and {team2.name} players.
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Top Performers */}
              <div>
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                  <Crown className="w-7 h-7 text-yellow-500" />
                  Tournament Top Performers
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <Card className="bg-gradient-to-br from-orange-50 to-red-50 border-orange-200">
                    <CardHeader className="pb-4">
                      <CardTitle className="flex items-center gap-2 text-orange-700">
                        <Trophy className="w-5 h-5" />
                        Leading Scorer
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-orange-800">{topRuns[0]?.runs || 0}</div>
                      <div className="text-sm text-orange-600">{topRuns[0]?.playerName || 'No data'}</div>
                      <div className="text-xs text-orange-500">{topRuns[0]?.teamName}</div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-200">
                    <CardHeader className="pb-4">
                      <CardTitle className="flex items-center gap-2 text-purple-700">
                        <Target className="w-5 h-5" />
                        Top Bowler
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-purple-800">{topWickets[0]?.wickets || 0}</div>
                      <div className="text-sm text-purple-600">{topWickets[0]?.playerName || 'No data'}</div>
                      <div className="text-xs text-purple-500">{topWickets[0]?.teamName}</div>
                    </CardContent>
                  </Card>

                  <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-200">
                    <CardHeader className="pb-4">
                      <CardTitle className="flex items-center gap-2 text-green-700">
                        <Zap className="w-5 h-5" />
                        Best Strike Rate
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-3xl font-bold text-green-800">{topStrikeRate[0]?.strikeRate.toFixed(1) || '0.0'}</div>
                      <div className="text-sm text-green-600">{topStrikeRate[0]?.playerName || 'No data'}</div>
                      <div className="text-xs text-green-500">{topStrikeRate[0]?.teamName}</div>
                    </CardContent>
                  </Card>
                </div>
              </div>

              {/* Search and Controls */}
              <div className="bg-white rounded-2xl p-6 shadow-lg">
                <div className="flex flex-col lg:flex-row gap-4 items-center">
                  <div className="flex-1 relative">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search players by name..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-gray-50 border-2 border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-gray-800 placeholder-gray-500"
                    />
                  </div>
                  <div className="flex gap-3 flex-wrap">
                    {[
                      { key: 'runs', label: 'Runs', icon: Trophy },
                      { key: 'wickets', label: 'Wickets', icon: Target },
                      { key: 'matches', label: 'Matches', icon: Users },
                      { key: 'strikeRate', label: 'Strike Rate', icon: Zap }
                    ].map(({ key, label, icon: Icon }) => (
                      <Button
                        key={key}
                        variant={sortBy === key ? 'default' : 'outline'}
                        onClick={() => setSortBy(key as any)}
                        className={`px-4 py-2 rounded-xl transition-all duration-200 backdrop-blur-sm ${
                          sortBy === key
                            ? 'bg-blue-600/90 text-white shadow-lg'
                            : 'bg-white/80 border-2 border-gray-200/50 text-gray-700 hover:border-blue-300 hover:text-blue-600'
                        }`}
                      >
                        <Icon className="w-4 h-4 mr-2" />
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Team-wise Player Display */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Team 1 */}
                <Card className="bg-white rounded-2xl shadow-lg border-0 overflow-hidden">
                  <CardHeader className="bg-blue-500/90 text-white p-6">
                    <CardTitle className="flex items-center gap-3 text-lg">
                      {team1.logo ? (
                        <img src={team1.logo} alt={team1.name} className="w-8 h-8 rounded-full" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
                          {team1.name.charAt(0)}
                        </div>
                      )}
                      {team1.name} ({team1Players.length} players)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 max-h-96 overflow-y-auto">
                    <div className="space-y-3">
                      {team1Players.map((player, index) => (
                        <div key={player.playerId} className="flex items-center gap-4 p-3 bg-blue-50/50 rounded-xl hover:bg-blue-100/50 transition-colors">
                          <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-800">{player.playerName}</p>
                            <p className="text-sm text-gray-600">
                              {player.runs} runs • {player.wickets} wickets • {player.matches} matches
                            </p>
                            <p className="text-xs text-gray-500">
                              SR: {player.strikeRate.toFixed(1)} • Eco: {player.economyRate.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                      {team1Players.length === 0 && (
                        <p className="text-center text-gray-500 py-4">No players found</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Team 2 */}
                <Card className="bg-white rounded-2xl shadow-lg border-0 overflow-hidden">
                  <CardHeader className="bg-purple-500/90 text-white p-6">
                    <CardTitle className="flex items-center gap-3 text-lg">
                      {team2.logo ? (
                        <img src={team2.logo} alt={team2.name} className="w-8 h-8 rounded-full" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold">
                          {team2.name.charAt(0)}
                        </div>
                      )}
                      {team2.name} ({team2Players.length} players)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6 max-h-96 overflow-y-auto">
                    <div className="space-y-3">
                      {team2Players.map((player, index) => (
                        <div key={player.playerId} className="flex items-center gap-4 p-3 bg-purple-50/50 rounded-xl hover:bg-purple-100/50 transition-colors">
                          <div className="w-8 h-8 rounded-full bg-purple-500 text-white flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-800">{player.playerName}</p>
                            <p className="text-sm text-gray-600">
                              {player.runs} runs • {player.wickets} wickets • {player.matches} matches
                            </p>
                            <p className="text-xs text-gray-500">
                              SR: {player.strikeRate.toFixed(1)} • Eco: {player.economyRate.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      ))}
                      {team2Players.length === 0 && (
                        <p className="text-center text-gray-500 py-4">No players found</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}