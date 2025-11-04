"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PlayerCareerDashboard } from '@/components/player-career-dashboard';
import { PlayerCareerAnalytics } from '@/components/player-career-analytics';
import { ArrowLeft, Edit, Share, Download, Calendar, MapPin, Flag } from 'lucide-react';
import Link from 'next/link';

interface PlayerProfile {
  id: number;
  name: string;
  rating?: number;
  role?: string;
  bowlingStyle?: string;
  battingStyle?: string;
  dateOfBirth?: string;
  nationality?: string;
  createdAt: string;
  updatedAt: string;
}

interface CareerSummary {
  totalMatches: number;
  totalRuns: number;
  totalWickets: number;
  ballsFaced: number;
  ballsBowled: number;
  fours: number;
  sixes: number;
  maidens: number;
  runsConceded: number;
  battingAverage: number;
  bowlingAverage: number;
  economyRate: number;
}

export default function PlayerProfilePage() {
  const params = useParams();
  const router = useRouter();
  const playerId = parseInt(params.id as string);

  const [player, setPlayer] = useState<PlayerProfile | null>(null);
  const [careerSummary, setCareerSummary] = useState<CareerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (playerId) {
      fetchPlayerData();
    }
  }, [playerId]);

  const fetchPlayerData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch player basic info
      const playerResponse = await fetch(`/api/players`);
      const playersData = await playerResponse.json();
      const playerInfo = playersData.players?.find((p: any) => p.id === playerId);

      if (!playerInfo) {
        setError('Player not found');
        return;
      }

      setPlayer(playerInfo);

      // Fetch career data
      const careerResponse = await fetch(`/api/player-career?playerId=${playerId}`);
      if (careerResponse.ok) {
        const careerData = await careerResponse.json();
        setCareerSummary(careerData.careerStats);
      }

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${player?.name} - Cricket Profile`,
          text: `Check out ${player?.name}'s cricket career statistics`,
          url: window.location.href,
        });
      } catch (err) {
        console.log('Error sharing:', err);
      }
    } else {
      // Fallback: copy to clipboard
      navigator.clipboard.writeText(window.location.href);
      // You could show a toast here
    }
  };

  const handleExport = () => {
    // Export player data as JSON
    const exportData = {
      player,
      careerSummary,
      exportDate: new Date().toISOString(),
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `${player?.name.replace(/\s+/g, '_')}_career_data.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </div>
    );
  }

  if (error || !player) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-red-500 mb-4">
              {error || 'Player not found'}
            </div>
            <Link href="/players">
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Players
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <Link href="/players">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Players
          </Button>
        </Link>
        
        <div className="flex space-x-2">
          <Button variant="outline" size="sm" onClick={handleShare}>
            <Share className="h-4 w-4 mr-2" />
            Share
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
          <Button variant="outline" size="sm">
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
        </div>
      </div>

      {/* Player Header Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center space-x-6">
            <Avatar className="h-24 w-24">
              <AvatarFallback className="text-2xl font-bold">
                {player.name.split(' ').map(n => n[0]).join('')}
              </AvatarFallback>
            </Avatar>
            
            <div className="flex-1">
              <div className="flex items-center space-x-3 mb-2">
                <h1 className="text-3xl font-bold">{player.name}</h1>
                {player.rating && (
                  <Badge variant="default" className="text-lg px-3 py-1">
                    {player.rating}
                  </Badge>
                )}
              </div>
              
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {player.role && (
                  <Badge variant="secondary">
                    {player.role}
                  </Badge>
                )}
                {player.battingStyle && (
                  <Badge variant="outline">
                    {player.battingStyle} Bat
                  </Badge>
                )}
                {player.bowlingStyle && (
                  <Badge variant="outline">
                    {player.bowlingStyle}
                  </Badge>
                )}
              </div>

              <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                {player.dateOfBirth && (
                  <div className="flex items-center space-x-1">
                    <Calendar className="h-4 w-4" />
                    <span>Born: {new Date(player.dateOfBirth).toLocaleDateString()}</span>
                  </div>
                )}
                {player.nationality && (
                  <div className="flex items-center space-x-1">
                    <Flag className="h-4 w-4" />
                    <span>{player.nationality}</span>
                  </div>
                )}
                <div className="flex items-center space-x-1">
                  <Calendar className="h-4 w-4" />
                  <span>Joined: {new Date(player.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Career Stats Overview */}
      {careerSummary && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{careerSummary.totalMatches}</div>
              <div className="text-sm text-muted-foreground">Matches</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{careerSummary.totalRuns}</div>
              <div className="text-sm text-muted-foreground">Runs</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{careerSummary.totalWickets}</div>
              <div className="text-sm text-muted-foreground">Wickets</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-purple-600">{careerSummary.battingAverage.toFixed(1)}</div>
              <div className="text-sm text-muted-foreground">Strike Rate</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-orange-600">{careerSummary.economyRate.toFixed(2)}</div>
              <div className="text-sm text-muted-foreground">Economy</div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-yellow-600">{careerSummary.fours + careerSummary.sixes}</div>
              <div className="text-sm text-muted-foreground">Boundaries</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Main Content Tabs */}
      <Tabs defaultValue="career" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="career">Career Dashboard</TabsTrigger>
          <TabsTrigger value="analytics">Advanced Analytics</TabsTrigger>
          <TabsTrigger value="records">Records & Achievements</TabsTrigger>
        </TabsList>

        <TabsContent value="career" className="mt-6">
          <PlayerCareerDashboard playerId={playerId} />
        </TabsContent>

        <TabsContent value="analytics" className="mt-6">
          <PlayerCareerAnalytics playerId={playerId} playerName={player.name} />
        </TabsContent>

        <TabsContent value="records" className="mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Batting Records */}
            <Card>
              <CardHeader>
                <CardTitle>Batting Records</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {careerSummary && (
                  <>
                    <div className="flex justify-between items-center">
                      <span>Total Runs</span>
                      <span className="font-bold text-green-600">{careerSummary.totalRuns}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Balls Faced</span>
                      <span className="font-medium">{careerSummary.ballsFaced}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Strike Rate</span>
                      <span className="font-medium">{careerSummary.battingAverage.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Fours</span>
                      <span className="font-medium">{careerSummary.fours}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Sixes</span>
                      <span className="font-medium">{careerSummary.sixes}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Boundary %</span>
                      <span className="font-medium">
                        {careerSummary.ballsFaced > 0 ? 
                          (((careerSummary.fours + careerSummary.sixes) / careerSummary.ballsFaced) * 100).toFixed(1) : 0}%
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            {/* Bowling Records */}
            <Card>
              <CardHeader>
                <CardTitle>Bowling Records</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {careerSummary && (
                  <>
                    <div className="flex justify-between items-center">
                      <span>Total Wickets</span>
                      <span className="font-bold text-blue-600">{careerSummary.totalWickets}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Balls Bowled</span>
                      <span className="font-medium">{careerSummary.ballsBowled}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Economy Rate</span>
                      <span className="font-medium">{careerSummary.economyRate.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Bowling Average</span>
                      <span className="font-medium">{careerSummary.bowlingAverage.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Maidens</span>
                      <span className="font-medium">{careerSummary.maidens}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Strike Rate</span>
                      <span className="font-medium">
                        {careerSummary.totalWickets > 0 ? 
                          (careerSummary.ballsBowled / careerSummary.totalWickets).toFixed(1) : 'N/A'}
                      </span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}