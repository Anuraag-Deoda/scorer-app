"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PlayerCareerDashboard } from './player-career-dashboard';
import { History, Plus, Trophy, Users, TrendingUp } from 'lucide-react';

interface Player {
  id: number;
  name: string;
  rating?: number;
  role?: string;
}

interface PlayerCareerHistoryProps {
  players: Player[];
  onPlayerUpdate?: (playerId: number) => void;
}

interface Achievement {
  type: string;
  title: string;
  description?: string;
  value?: number;
  venue?: string;
  opponent?: string;
  category: string;
  isMilestone: boolean;
}

interface Transfer {
  playerId: number;
  fromTeamId?: number;
  toTeamId: number;
  tournamentId?: string;
  transferType: string;
  auctionPrice?: number;
  reason?: string;
}

export function PlayerCareerHistory({ players, onPlayerUpdate }: PlayerCareerHistoryProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null);
  const [showDashboard, setShowDashboard] = useState(false);
  const [showAddAchievement, setShowAddAchievement] = useState(false);
  const [showAddTransfer, setShowAddTransfer] = useState(false);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);

  // Achievement form state
  const [achievementForm, setAchievementForm] = useState<Achievement>({
    type: '',
    title: '',
    description: '',
    value: undefined,
    venue: '',
    opponent: '',
    category: 'batting',
    isMilestone: false,
  });

  // Transfer form state
  const [transferForm, setTransferForm] = useState<Transfer>({
    playerId: 0,
    fromTeamId: undefined,
    toTeamId: 0,
    tournamentId: '',
    transferType: 'auction',
    auctionPrice: undefined,
    reason: '',
  });

  useEffect(() => {
    fetchTournaments();
    fetchTeams();
  }, []);

  const fetchTournaments = async () => {
    try {
      const response = await fetch('/api/tournaments');
      if (response.ok) {
        const data = await response.json();
        setTournaments(data);
      }
    } catch (error) {
      console.error('Error fetching tournaments:', error);
    }
  };

  const fetchTeams = async () => {
    try {
      const response = await fetch('/api/teams');
      if (response.ok) {
        const data = await response.json();
        setTeams(data);
      }
    } catch (error) {
      console.error('Error fetching teams:', error);
    }
  };

  const handleAddAchievement = async () => {
    if (!selectedPlayer || !achievementForm.type || !achievementForm.title) return;

    try {
      const response = await fetch('/api/player-achievements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: selectedPlayer.id,
          ...achievementForm,
        }),
      });

      if (response.ok) {
        setShowAddAchievement(false);
        setAchievementForm({
          type: '',
          title: '',
          description: '',
          value: undefined,
          venue: '',
          opponent: '',
          category: 'batting',
          isMilestone: false,
        });
        onPlayerUpdate?.(selectedPlayer.id);
      }
    } catch (error) {
      console.error('Error adding achievement:', error);
    }
  };

  const handleAddTransfer = async () => {
    if (!selectedPlayer || !transferForm.toTeamId) return;

    try {
      const response = await fetch('/api/player-transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...transferForm,
          playerId: selectedPlayer.id,
        }),
      });

      if (response.ok) {
        setShowAddTransfer(false);
        setTransferForm({
          playerId: 0,
          fromTeamId: undefined,
          toTeamId: 0,
          tournamentId: '',
          transferType: 'auction',
          auctionPrice: undefined,
          reason: '',
        });
        onPlayerUpdate?.(selectedPlayer.id);
      }
    } catch (error) {
      console.error('Error adding transfer:', error);
    }
  };

  const achievementTypes = [
    { value: 'century', label: 'Century' },
    { value: 'half-century', label: 'Half Century' },
    { value: 'five-wickets', label: 'Five Wickets' },
    { value: 'hat-trick', label: 'Hat Trick' },
    { value: 'man-of-match', label: 'Man of the Match' },
    { value: 'player-of-series', label: 'Player of the Series' },
    { value: 'orange-cap', label: 'Orange Cap' },
    { value: 'purple-cap', label: 'Purple Cap' },
    { value: 'best-figures', label: 'Best Bowling Figures' },
    { value: 'fastest-fifty', label: 'Fastest Fifty' },
    { value: 'most-sixes', label: 'Most Sixes in Match' },
  ];

  const transferTypes = [
    { value: 'auction', label: 'Auction' },
    { value: 'trade', label: 'Trade' },
    { value: 'release', label: 'Release' },
    { value: 'retention', label: 'Retention' },
    { value: 'draft', label: 'Draft' },
  ];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <History className="h-5 w-5" />
            <span>Player Career Management</span>
          </CardTitle>
          <CardDescription>
            View and manage player career history, achievements, and transfers
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {/* Player Selection */}
            <div>
              <Label htmlFor="player-select">Select Player</Label>
              <Select
                value={selectedPlayer?.id.toString() || ''}
                onValueChange={(value) => {
                  const player = players.find(p => p.id === parseInt(value));
                  setSelectedPlayer(player || null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a player..." />
                </SelectTrigger>
                <SelectContent>
                  {players.map((player) => (
                    <SelectItem key={player.id} value={player.id.toString()}>
                      <div className="flex items-center space-x-2">
                        <span>{player.name}</span>
                        {player.role && (
                          <Badge variant="outline" className="text-xs">
                            {player.role}
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Action Buttons */}
            {selectedPlayer && (
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => setShowDashboard(true)}
                  className="flex items-center space-x-2"
                >
                  <TrendingUp className="h-4 w-4" />
                  <span>View Career Dashboard</span>
                </Button>

                <Dialog open={showAddAchievement} onOpenChange={setShowAddAchievement}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="flex items-center space-x-2">
                      <Trophy className="h-4 w-4" />
                      <span>Add Achievement</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Achievement for {selectedPlayer.name}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="achievement-type">Achievement Type</Label>
                        <Select
                          value={achievementForm.type}
                          onValueChange={(value) => setAchievementForm(prev => ({ ...prev, type: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select achievement type..." />
                          </SelectTrigger>
                          <SelectContent>
                            {achievementTypes.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor="achievement-title">Title</Label>
                        <Input
                          id="achievement-title"
                          value={achievementForm.title}
                          onChange={(e) => setAchievementForm(prev => ({ ...prev, title: e.target.value }))}
                          placeholder="e.g., Century vs Team A"
                        />
                      </div>

                      <div>
                        <Label htmlFor="achievement-description">Description</Label>
                        <Textarea
                          id="achievement-description"
                          value={achievementForm.description}
                          onChange={(e) => setAchievementForm(prev => ({ ...prev, description: e.target.value }))}
                          placeholder="Additional details about the achievement..."
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="achievement-value">Value (optional)</Label>
                          <Input
                            id="achievement-value"
                            type="number"
                            value={achievementForm.value || ''}
                            onChange={(e) => setAchievementForm(prev => ({ 
                              ...prev, 
                              value: e.target.value ? parseInt(e.target.value) : undefined 
                            }))}
                            placeholder="Runs/Wickets"
                          />
                        </div>

                        <div>
                          <Label htmlFor="achievement-category">Category</Label>
                          <Select
                            value={achievementForm.category}
                            onValueChange={(value) => setAchievementForm(prev => ({ ...prev, category: value }))}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="batting">Batting</SelectItem>
                              <SelectItem value="bowling">Bowling</SelectItem>
                              <SelectItem value="fielding">Fielding</SelectItem>
                              <SelectItem value="leadership">Leadership</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="achievement-venue">Venue (optional)</Label>
                          <Input
                            id="achievement-venue"
                            value={achievementForm.venue}
                            onChange={(e) => setAchievementForm(prev => ({ ...prev, venue: e.target.value }))}
                            placeholder="Ground name"
                          />
                        </div>

                        <div>
                          <Label htmlFor="achievement-opponent">Opponent (optional)</Label>
                          <Input
                            id="achievement-opponent"
                            value={achievementForm.opponent}
                            onChange={(e) => setAchievementForm(prev => ({ ...prev, opponent: e.target.value }))}
                            placeholder="Opponent team"
                          />
                        </div>
                      </div>

                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="is-milestone"
                          checked={achievementForm.isMilestone}
                          onChange={(e) => setAchievementForm(prev => ({ ...prev, isMilestone: e.target.checked }))}
                        />
                        <Label htmlFor="is-milestone">Career Milestone</Label>
                      </div>

                      <div className="flex justify-end space-x-2">
                        <Button variant="outline" onClick={() => setShowAddAchievement(false)}>
                          Cancel
                        </Button>
                        <Button onClick={handleAddAchievement}>
                          Add Achievement
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>

                <Dialog open={showAddTransfer} onOpenChange={setShowAddTransfer}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="flex items-center space-x-2">
                      <Users className="h-4 w-4" />
                      <span>Add Transfer</span>
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Transfer for {selectedPlayer.name}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label htmlFor="transfer-type">Transfer Type</Label>
                        <Select
                          value={transferForm.transferType}
                          onValueChange={(value) => setTransferForm(prev => ({ ...prev, transferType: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {transferTypes.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                {type.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label htmlFor="tournament-select">Tournament (optional)</Label>
                        <Select
                          value={transferForm.tournamentId}
                          onValueChange={(value) => setTransferForm(prev => ({ ...prev, tournamentId: value }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select tournament..." />
                          </SelectTrigger>
                          <SelectContent>
                            {tournaments.map((tournament) => (
                              <SelectItem key={tournament.id} value={tournament.id}>
                                {tournament.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="from-team">From Team (optional)</Label>
                          <Select
                            value={transferForm.fromTeamId?.toString() || ''}
                            onValueChange={(value) => setTransferForm(prev => ({ 
                              ...prev, 
                              fromTeamId: value ? parseInt(value) : undefined 
                            }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Previous team..." />
                            </SelectTrigger>
                            <SelectContent>
                              {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id.toString()}>
                                  {team.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div>
                          <Label htmlFor="to-team">To Team</Label>
                          <Select
                            value={transferForm.toTeamId.toString() || ''}
                            onValueChange={(value) => setTransferForm(prev => ({ 
                              ...prev, 
                              toTeamId: parseInt(value) 
                            }))}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="New team..." />
                            </SelectTrigger>
                            <SelectContent>
                              {teams.map((team) => (
                                <SelectItem key={team.id} value={team.id.toString()}>
                                  {team.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="auction-price">Auction Price (optional)</Label>
                        <Input
                          id="auction-price"
                          type="number"
                          value={transferForm.auctionPrice || ''}
                          onChange={(e) => setTransferForm(prev => ({ 
                            ...prev, 
                            auctionPrice: e.target.value ? parseInt(e.target.value) : undefined 
                          }))}
                          placeholder="Price in rupees"
                        />
                      </div>

                      <div>
                        <Label htmlFor="transfer-reason">Reason (optional)</Label>
                        <Textarea
                          id="transfer-reason"
                          value={transferForm.reason}
                          onChange={(e) => setTransferForm(prev => ({ ...prev, reason: e.target.value }))}
                          placeholder="Reason for transfer..."
                        />
                      </div>

                      <div className="flex justify-end space-x-2">
                        <Button variant="outline" onClick={() => setShowAddTransfer(false)}>
                          Cancel
                        </Button>
                        <Button onClick={handleAddTransfer}>
                          Add Transfer
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Career Dashboard Dialog */}
      {selectedPlayer && (
        <Dialog open={showDashboard} onOpenChange={setShowDashboard}>
          <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
            <PlayerCareerDashboard 
              playerId={selectedPlayer.id} 
              onClose={() => setShowDashboard(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}