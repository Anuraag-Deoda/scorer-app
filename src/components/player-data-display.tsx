"use client";

import { useState, useEffect } from 'react';
import './player-data-display.css';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Trophy, Target, Zap, TrendingUp, Users, Award, Search, Filter, Star, Medal, Crown, ChevronRight, BarChart3, Activity, X } from 'lucide-react';

interface PlayerStats {
  playerId: number;
  playerName: string;
  matches: number;
  runs: number;
  wickets: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  economyRate: number;
  maidens: number;
  highestScore?: number;
  fifties?: number;
  centuries?: number;
  ballsBowled: number;
  teamLogo?: string;
}

interface PlayerDataDisplayProps {
  onClose: () => void;
  players: PlayerStats[];
  isGlobalStats?: boolean; // New prop to differentiate between global and tournament stats
  tournamentName?: string; // Optional tournament name for context
}

export default function PlayerDataDisplay({ onClose, players, isGlobalStats = false, tournamentName }: PlayerDataDisplayProps) {
  console.log('Rendering PlayerDataDisplay with players:', players);
  const [flippedCards, setFlippedCards] = useState<Set<number>>(new Set());
  const [sortBy, setSortBy] = useState<'runs' | 'wickets' | 'matches' | 'strikeRate'>('runs');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const toggleCard = (playerId: number) => {
    const newFlipped = new Set(flippedCards);
    if (newFlipped.has(playerId)) {
      newFlipped.delete(playerId);
    } else {
      newFlipped.add(playerId);
    }
    setFlippedCards(newFlipped);
  };

  const getSortedPlayers = () => {
    if (!players || players.length === 0) return [];
    const filtered = players.filter(p => 
      p.playerName.toLowerCase().includes(searchQuery.toLowerCase())
    );
    return filtered.sort((a, b) => {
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
    console.log('Calculating top performers from players:', players);
    if (!players || players.length === 0) return { topRuns: [], topWickets: [], topStrikeRate: [] };
    const topRuns = [...players].sort((a, b) => b.runs - a.runs).slice(0, 3);
    const topWickets = [...players].sort((a, b) => b.wickets - a.wickets).slice(0, 3);
    const topStrikeRate = [...players].filter(p => p.ballsFaced >= 20).sort((a, b) => b.strikeRate - a.strikeRate).slice(0, 3);
    
    return { topRuns, topWickets, topStrikeRate };
  };

  const { topRuns, topWickets, topStrikeRate } = getTopPerformers();

  const hasData = players && players.length > 0 && players.some(p => p.matches > 0);

  type StatCardProps = {
    icon: React.ComponentType<any>;
    title: string;
    value: string | number;
    subtitle: string;
    iconColor: string;
  };

  const StatCard = ({ icon: Icon, title, value, subtitle, iconColor }: StatCardProps) => (
    <div className="relative overflow-hidden rounded-2xl p-6 bg-white/80 backdrop-blur-sm border border-white/20 shadow-lg hover:shadow-xl transition-all duration-300 group hover:scale-105">
      <div className="absolute top-0 right-0 w-32 h-32 -mr-8 -mt-8 opacity-20">
        <Icon className="w-full h-full text-gray-200" />
      </div>
      <div className="relative z-10">
        <div className={`inline-flex items-center justify-center w-12 h-12 rounded-xl ${iconColor} mb-4 shadow-sm`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        <h3 className="text-lg font-bold text-gray-800 mb-1">{title}</h3>
        <p className="text-3xl font-bold text-gray-900 mb-1">{value}</p>
        <p className="text-sm text-gray-600">{subtitle}</p>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-3xl shadow-2xl max-w-7xl w-full max-h-[95vh] overflow-hidden border border-gray-200">
        {/* Header */}
        <div className="relative bg-blue-600/90 backdrop-blur-sm p-8 text-white">
          <div className="absolute inset-0 bg-black/20"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-4xl font-bold mb-2 flex items-center gap-3">
                  <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                    <BarChart3 className="w-8 h-8" />
                  </div>
                  {isGlobalStats ? 'Global Player Performance' : `${tournamentName || 'Tournament'} Statistics`}
                </h1>
                <p className="text-xl text-white/90">
                  {hasData ? (
                    isGlobalStats 
                      ? `Global analytics across all tournaments for ${players?.length || 0} players`
                      : `Tournament-specific analytics for ${players?.length || 0} players`
                  ) : (
                    isGlobalStats 
                      ? 'Awaiting match data across tournaments to display global statistics'
                      : 'Awaiting tournament match data to display statistics'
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
        </div>

        <div className="p-8 overflow-y-auto max-h-[calc(95vh-200px)] bg-gray-50">
          {!hasData ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="relative">
                <div className="w-24 h-24 bg-blue-100/70 backdrop-blur-sm rounded-3xl flex items-center justify-center mb-6 shadow-lg border border-white/50">
                  <Activity className="w-12 h-12 text-purple-600" />
                </div>
                <div className="absolute -top-2 -right-2 w-8 h-8 bg-yellow-400/80 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg animate-bounce border border-yellow-300/50">
                  <Star className="w-4 h-4 text-yellow-800" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-3">
                {isGlobalStats ? 'Global Stats Ready!' : 'Tournament Stats Ready!'}
              </h3>
              <p className="text-gray-600 text-lg max-w-md">
                {isGlobalStats 
                  ? 'Your global player statistics dashboard is ready. Complete matches across tournaments to see comprehensive analytics here.'
                  : 'Your tournament player statistics dashboard is ready. Complete some matches to see detailed analytics and performance insights here.'
                }
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Performance Overview */}
              <div>
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                  <Crown className="w-7 h-7 text-yellow-500" />
                  {isGlobalStats ? 'Global Top Performers' : 'Tournament Top Performers'}
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <StatCard
                    icon={Trophy}
                    title={isGlobalStats ? "Global Leading Scorer" : "Leading Run Scorer"}
                    value={topRuns[0]?.runs || 0}
                    subtitle={topRuns[0]?.playerName || 'No data'}
                    iconColor="bg-gradient-to-br from-orange-500 to-red-600"
                  />
                  <StatCard
                    icon={Target}
                    title={isGlobalStats ? "Global Top Bowler" : "Top Wicket Taker"}
                    value={topWickets[0]?.wickets || 0}
                    subtitle={topWickets[0]?.playerName || 'No data'}
                    iconColor="bg-gradient-to-br from-purple-500 to-indigo-600"
                  />
                  <StatCard
                    icon={Zap}
                    title={isGlobalStats ? "Global Best Strike Rate" : "Best Strike Rate"}
                    value={`${topStrikeRate[0]?.strikeRate.toFixed(1) || '0.0'}`}
                    subtitle={topStrikeRate[0]?.playerName || 'No data'}
                    iconColor="bg-gradient-to-br from-green-500 to-emerald-600"
                  />
                </div>
              </div>

              {/* Leaderboards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="bg-white rounded-2xl shadow-lg border-0 overflow-hidden">
                  <CardHeader className="bg-orange-500/90 backdrop-blur-sm text-white p-6">
                    <CardTitle className="flex items-center gap-3 text-lg">
                      <Trophy className="w-6 h-6" />
                      {isGlobalStats ? 'Global Batting Champions' : 'Tournament Batting Champions'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {topRuns.slice(0, 3).map((player, index) => (
                        <div key={player.playerId} className="flex items-center gap-4 p-3 bg-orange-50/50 backdrop-blur-sm rounded-xl hover:bg-orange-100/50 transition-colors">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                            index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-orange-400'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-800">{player.playerName}</p>
                            <p className="text-sm text-gray-600">{player.runs} runs</p>
                          </div>
                          <Medal className="w-5 h-5 text-orange-500" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white rounded-2xl shadow-lg border-0 overflow-hidden">
                  <CardHeader className="bg-purple-500/90 backdrop-blur-sm text-white p-6">
                    <CardTitle className="flex items-center gap-3 text-lg">
                      <Target className="w-6 h-6" />
                      {isGlobalStats ? 'Global Bowling Masters' : 'Tournament Bowling Masters'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {topWickets.slice(0, 3).map((player, index) => (
                        <div key={player.playerId} className="flex items-center gap-4 p-3 bg-purple-50/50 backdrop-blur-sm rounded-xl hover:bg-purple-100/50 transition-colors">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                            index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-orange-400'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-800">{player.playerName}</p>
                            <p className="text-sm text-gray-600">{player.wickets} wickets</p>
                          </div>
                          <Target className="w-5 h-5 text-purple-500" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-white rounded-2xl shadow-lg border-0 overflow-hidden">
                  <CardHeader className="bg-green-500/90 backdrop-blur-sm text-white p-6">
                    <CardTitle className="flex items-center gap-3 text-lg">
                      <Zap className="w-6 h-6" />
                      {isGlobalStats ? 'Global Power Hitters' : 'Tournament Power Hitters'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      {topStrikeRate.slice(0, 3).map((player, index) => (
                        <div key={player.playerId} className="flex items-center gap-4 p-3 bg-green-50/50 backdrop-blur-sm rounded-xl hover:bg-green-100/50 transition-colors">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm ${
                            index === 0 ? 'bg-yellow-500' : index === 1 ? 'bg-gray-400' : 'bg-orange-400'
                          }`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <p className="font-semibold text-gray-800">{player.playerName}</p>
                            <p className="text-sm text-gray-600">SR: {player.strikeRate.toFixed(1)}</p>
                          </div>
                          <Zap className="w-5 h-5 text-green-500" />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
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

              {/* Player Cards */}
              <div>
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-3">
                  <Users className="w-7 h-7 text-blue-500" />
                  All Players ({sortedPlayers.length})
                </h2>
                
                {sortedPlayers.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-2xl shadow-lg">
                    <Search className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No players found</h3>
                    <p className="text-gray-500">Try adjusting your search criteria</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {sortedPlayers.map((player) => (
                      <div
                        key={player.playerId}
                        className={`flip-card-container ${flippedCards.has(player.playerId) ? 'flipped' : ''}`}
                        onClick={() => toggleCard(player.playerId)}
                      >
                        <div className="flip-card-inner">
                          {/* Front Card */}
                          <div className="flip-card-front">
                            <Card className="w-full h-full bg-gradient-to-br from-white to-gray-50 shadow-lg hover:shadow-2xl transition-all duration-300 border-0 rounded-2xl overflow-hidden">
                              {player.teamLogo && (
                                <div className="absolute inset-0 bg-cover bg-center opacity-20" style={{ backgroundImage: `url(${player.teamLogo})` }} />
                              )}
                              <div className="relative z-10 h-full flex flex-col">
                                <CardHeader className="pb-4 pt-6">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                                        <Users className="w-6 h-6 text-white" />
                                      </div>
                                      <div>
                                        <CardTitle className="text-xl text-gray-800">{player.playerName}</CardTitle>
                                        <p className="text-sm text-gray-600">{player.matches} matches played</p>
                                      </div>
                                    </div>
                                    <ChevronRight className="w-5 h-5 text-gray-400 transition-colors" />
                                  </div>
                                </CardHeader>
                                <CardContent className="flex-1 pt-0">
                                  <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div className="bg-orange-100/70 backdrop-blur-sm p-4 rounded-xl border border-orange-200/50">
                                      <div className="flex items-center gap-2 mb-2">
                                        <Trophy className="w-4 h-4 text-orange-600" />
                                        <span className="text-sm font-medium text-orange-800">Runs</span>
                                      </div>
                                      <p className="text-2xl font-bold text-orange-700">{player.runs}</p>
                                      <p className="text-xs text-orange-600">HS: {player.highestScore ?? 'N/A'}</p>
                                    </div>
                                    <div className="bg-purple-100/70 backdrop-blur-sm p-4 rounded-xl border border-purple-200/50">
                                      <div className="flex items-center gap-2 mb-2">
                                        <Target className="w-4 h-4 text-purple-600" />
                                        <span className="text-sm font-medium text-purple-800">Wickets</span>
                                      </div>
                                      <p className="text-2xl font-bold text-purple-700">{player.wickets}</p>
                                      <p className="text-xs text-purple-600">Best bowling</p>
                                    </div>
                                  </div>
                                  <div className="bg-gray-100/70 backdrop-blur-sm p-3 rounded-xl border border-gray-200/50">
                                    <div className="flex justify-between items-center text-sm">
                                      <span className="text-gray-600">Strike Rate</span>
                                      <span className="font-bold text-gray-800">{player.strikeRate.toFixed(1)}</span>
                                    </div>
                                  </div>
                                  <div className="mt-4 text-center">
                                    <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
                                      <Star className="w-3 h-3" />
                                      Click for detailed stats
                                    </p>
                                  </div>
                                </CardContent>
                              </div>
                            </Card>
                          </div>

                          {/* Back Card */}
                          <div className="flip-card-back">
                            <Card className="w-full h-full bg-gradient-to-br from-slate-900 to-gray-900 shadow-2xl text-white border-0 rounded-2xl overflow-hidden">
                              <CardHeader className="pb-4 pt-6">
                                <CardTitle className="text-xl text-center flex items-center justify-center gap-2">
                                  <BarChart3 className="w-5 h-5 text-blue-400" />
                                  Detailed Analytics
                                </CardTitle>
                              </CardHeader>
                              <CardContent className="pt-0">
                                <div className="grid grid-cols-3 gap-3 mb-4">
                                  {[
                                    { label: 'Balls Faced', value: player.ballsFaced, color: 'bg-blue-500' },
                                    { label: '4s', value: player.fours, color: 'bg-green-500' },
                                    { label: '6s', value: player.sixes, color: 'bg-purple-500' },
                                    { label: '50s', value: player.fifties ?? 0, color: 'bg-yellow-500' },
                                    { label: '100s', value: player.centuries ?? 0, color: 'bg-red-500' },
                                    { label: 'Balls Bowled', value: player.ballsBowled, color: 'bg-orange-500' }
                                  ].map((stat, idx) => (
                                    <div key={idx} className="bg-white/20 backdrop-blur-sm p-3 rounded-lg text-center border border-white/30">
                                      <div className={`w-2 h-2 ${stat.color} rounded-full mx-auto mb-1`}></div>
                                      <div className="font-bold text-lg">{stat.value}</div>
                                      <div className="text-xs text-gray-300">{stat.label}</div>
                                    </div>
                                  ))}
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                  {[
                                    { label: 'Strike Rate', value: player.strikeRate.toFixed(1) },
                                    { label: 'Economy', value: player.economyRate.toFixed(2) },
                                    { label: 'Maidens', value: player.maidens }
                                  ].map((stat, idx) => (
                                    <div key={idx} className="bg-white/15 backdrop-blur-sm p-3 rounded-lg text-center border border-white/20">
                                      <div className="font-bold">{stat.value}</div>
                                      <div className="text-xs text-gray-400">{stat.label}</div>
                                    </div>
                                  ))}
                                </div>
                                <div className="mt-4 text-center">
                                  <p className="text-xs text-gray-400 flex items-center justify-center gap-1">
                                    <Star className="w-3 h-3" />
                                    Click to flip back
                                  </p>
                                </div>
                              </CardContent>
                            </Card>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}