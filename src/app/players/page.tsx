"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Search, Users, TrendingUp, Trophy, BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { PlayerCleanupDialog } from '@/components/player-cleanup-dialog';
import { TournamentDataMigration } from '@/components/tournament-data-migration';

interface Player {
  id: number;
  name: string;
  rating?: number;
  role?: string;
  bowlingStyle?: string;
  battingStyle?: string;
  nationality?: string;
}

interface PlayerStats {
  totalMatches: number;
  totalRuns: number;
  totalWickets: number;
  battingAverage: number;
  bowlingAverage: number;
  strikeRate: number;
  economyRate: number;
}

export default function PlayersPage() {
  const [players, setPlayers] = useState<Player[]>([]);
  const [playerStats, setPlayerStats] = useState<Record<number, PlayerStats>>({});
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRole, setSelectedRole] = useState<string>('all');

  useEffect(() => {
    fetchPlayers();
  }, []);

  const fetchPlayers = async () => {
    try {
      setLoading(true);
      
      // Fetch players
      const playersResponse = await fetch('/api/players');
      const playersData = await playersResponse.json();
      const playersList = playersData.players || [];
      setPlayers(playersList);

      // For now, let's create basic stats from the player data itself
      // Later this will be replaced with actual career stats
      const statsMap: Record<number, PlayerStats> = {};
      
      playersList.forEach((player: Player) => {
        // Create default stats - these will be populated when matches are played
        statsMap[player.id] = {
          totalMatches: 0,
          totalRuns: 0,
          totalWickets: 0,
          battingAverage: 0,
          bowlingAverage: 0,
          strikeRate: 0,
          economyRate: 0,
        };
      });

      setPlayerStats(statsMap);
    } catch (error) {
      console.error('Error fetching players:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredPlayers = players.filter(player => {
    const matchesSearch = player.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = selectedRole === 'all' || player.role === selectedRole;
    return matchesSearch && matchesRole;
  });

  const roles = ['all', 'batsman', 'bowler', 'all-rounder', 'wicket-keeper'];

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Players</h1>
          <p className="text-muted-foreground">
            Comprehensive player profiles and career analytics
          </p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">
              {filteredPlayers.length} players
            </span>
          </div>
          <div className="flex space-x-2">
            <TournamentDataMigration />
            <PlayerCleanupDialog />
          </div>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search players..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              {roles.map((role) => (
                <Button
                  key={role}
                  variant={selectedRole === role ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSelectedRole(role)}
                  className="capitalize"
                >
                  {role}
                </Button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Players Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPlayers.map((player) => {
          const stats = playerStats[player.id];
          
          return (
            <Card key={player.id} className="hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-center space-x-3">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback className="font-bold">
                      {player.name.split(' ').map(n => n[0]).join('')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <CardTitle className="text-lg">{player.name}</CardTitle>
                    <div className="flex items-center space-x-2 mt-1">
                      {player.role && (
                        <Badge variant="secondary" className="text-xs">
                          {player.role}
                        </Badge>
                      )}
                      {player.rating && (
                        <Badge variant="outline" className="text-xs">
                          Rating: {player.rating}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                {/* Player Details */}
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {player.battingStyle && (
                    <div>
                      <span className="text-muted-foreground">Batting:</span>
                      <div className="font-medium">{player.battingStyle}</div>
                    </div>
                  )}
                  {player.bowlingStyle && (
                    <div>
                      <span className="text-muted-foreground">Bowling:</span>
                      <div className="font-medium">{player.bowlingStyle}</div>
                    </div>
                  )}
                </div>

                {/* Career Stats */}
                {stats ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-4 text-center">
                      <div>
                        <div className="text-2xl font-bold text-green-600">
                          {stats.totalRuns}
                        </div>
                        <div className="text-xs text-muted-foreground">Runs</div>
                      </div>
                      <div>
                        <div className="text-2xl font-bold text-blue-600">
                          {stats.totalWickets}
                        </div>
                        <div className="text-xs text-muted-foreground">Wickets</div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4 text-center text-sm">
                      <div>
                        <div className="font-medium">{stats.battingAverage.toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Strike Rate</div>
                      </div>
                      <div>
                        <div className="font-medium">{stats.economyRate.toFixed(2)}</div>
                        <div className="text-xs text-muted-foreground">Economy</div>
                      </div>
                    </div>

                    <div className="text-center text-sm text-muted-foreground">
                      {stats.totalMatches} matches played
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-muted-foreground text-sm py-4">
                    No career data available
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex space-x-2 pt-2">
                  <Link href={`/players/${player.id}`} className="flex-1">
                    <Button variant="default" size="sm" className="w-full">
                      <TrendingUp className="h-4 w-4 mr-2" />
                      View Profile
                    </Button>
                  </Link>
                  <Link href={`/players/${player.id}/analytics`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      <BarChart3 className="h-4 w-4 mr-2" />
                      Analytics
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Empty State */}
      {filteredPlayers.length === 0 && (
        <Card>
          <CardContent className="text-center py-12">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">No players found</h3>
            <p className="text-muted-foreground">
              {searchTerm || selectedRole !== 'all' 
                ? 'Try adjusting your search or filters'
                : 'No players have been added yet'
              }
            </p>
          </CardContent>
        </Card>
      )}

      {/* Quick Stats */}
      {filteredPlayers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Trophy className="h-5 w-5" />
              <span>Quick Stats</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold">
                  {Math.max(...Object.values(playerStats).map(s => s?.totalRuns || 0))}
                </div>
                <div className="text-sm text-muted-foreground">Highest Runs</div>
              </div>
              <div>
                <div className="text-2xl font-bold">
                  {Math.max(...Object.values(playerStats).map(s => s?.totalWickets || 0))}
                </div>
                <div className="text-sm text-muted-foreground">Most Wickets</div>
              </div>
              <div>
                <div className="text-2xl font-bold">
                  {Math.max(...Object.values(playerStats).map(s => s?.battingAverage || 0)).toFixed(1)}
                </div>
                <div className="text-sm text-muted-foreground">Best Strike Rate</div>
              </div>
              <div>
                <div className="text-2xl font-bold">
                  {Math.min(...Object.values(playerStats).filter(s => s?.economyRate > 0).map(s => s?.economyRate || 999)).toFixed(2)}
                </div>
                <div className="text-sm text-muted-foreground">Best Economy</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}