"use client";

import React, { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import {
  Trophy,
  TrendingUp,
  Calendar,
  Users,
  Award,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  Zap,
  BarChart3,
} from "lucide-react";

interface PlayerCareerData {
  player: {
    id: number;
    name: string;
    rating: number;
    role: string;
    bowlingStyle: string;
    battingStyle: string;
    dateOfBirth: string;
    nationality: string;
  };
  careerStats: {
    totalMatches: number;
    totalRuns: number;
    totalWickets: number;
    ballsFaced: number;
    ballsBowled: number;
    fours: number;
    sixes: number;
    maidens: number;
    runsConceded: number;
    strikeRate: number;
    battingAverage: number;
    bowlingAverage: number;
    economyRate: number;
  };
  teamTimeline: Array<{
    tournamentId: string;
    tournamentName: string;
    teamId: number;
    teamName: string;
    joinedDate: string;
    leftDate?: string;
    role?: string;
    captaincy: boolean;
    stats: {
      matches: number;
      runs: number;
      wickets: number;
      battingAverage: number;
      bowlingAverage: number;
      strikeRate: number;
      economyRate: number;
      manOfMatchAwards: number;
    };
  }>;
  achievements: Array<{
    id: number;
    type: string;
    title: string;
    description: string;
    value?: number;
    date: string;
    venue?: string;
    opponent?: string;
    category: string;
    isMilestone: boolean;
  }>;
  transfers: Array<{
    id: number;
    fromTeam?: { name: string };
    toTeam: { name: string };
    tournament?: { name: string };
    transferType: string;
    transferDate: string;
    auctionPrice?: number;
    reason?: string;
  }>;
  performanceTrends: Array<{
    matchDate: string;
    tournament: string;
    team: string;
    runs: number;
    wickets: number;
    strikeRate: number;
    economyRate: number;
    isManOfMatch: boolean;
  }>;
}

interface PlayerCareerDashboardProps {
  playerId: number;
  onClose?: () => void;
}

export function PlayerCareerDashboard({
  playerId,
  onClose,
}: PlayerCareerDashboardProps) {
  const [careerData, setCareerData] = useState<PlayerCareerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCareerData();
  }, [playerId]);

  const fetchCareerData = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/player-career?playerId=${playerId}`);
      if (!response.ok) throw new Error("Failed to fetch career data");
      const data = await response.json();
      setCareerData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <Card className="w-full max-w-6xl mx-auto">
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !careerData) {
    return (
      <Card className="w-full max-w-6xl mx-auto">
        <CardContent className="p-6">
          <div className="text-center text-red-500">
            Error loading career data: {error}
          </div>
        </CardContent>
      </Card>
    );
  }

  const {
    player,
    careerStats,
    teamTimeline,
    achievements,
    transfers,
    performanceTrends,
  } = careerData;

  // Calculate career highlights
  const careerHighlights = {
    bestBattingPerformance: Math.max(
      ...performanceTrends.map((p) => p.runs),
      0
    ),
    bestBowlingPerformance: Math.max(
      ...performanceTrends.map((p) => p.wickets),
      0
    ),
    manOfMatchCount: performanceTrends.filter((p) => p.isManOfMatch).length,
    teamsPlayed: new Set(teamTimeline.map((t) => t.teamName)).size,
    tournamentsPlayed: new Set(teamTimeline.map((t) => t.tournamentName)).size,
  };

  // Prepare performance trend data for charts
  const recentPerformance = performanceTrends
    .slice(0, 10)
    .reverse()
    .map((match, index) => ({
      match: `M${index + 1}`,
      runs: match.runs,
      wickets: match.wickets,
      strikeRate: match.strikeRate,
      economyRate: match.economyRate,
      date: new Date(match.matchDate).toLocaleDateString(),
    }));

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg font-bold">
                  {player.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")}
                </AvatarFallback>
              </Avatar>
              <div>
                <CardTitle className="text-2xl">{player.name}</CardTitle>
                <CardDescription className="text-lg">
                  {player.role} • Rating: {player.rating}
                </CardDescription>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge variant="secondary">{player.battingStyle}</Badge>
                  {player.bowlingStyle && (
                    <Badge variant="outline">{player.bowlingStyle}</Badge>
                  )}
                </div>
              </div>
            </div>
            {onClose && (
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* Career Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{careerStats.totalMatches}</div>
            <div className="text-sm text-muted-foreground">Matches Played</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{careerStats.totalRuns}</div>
            <div className="text-sm text-muted-foreground">Total Runs</div>
            <div className="text-xs text-green-600">
              Avg: {careerStats.battingAverage.toFixed(1)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{careerStats.totalWickets}</div>
            <div className="text-sm text-muted-foreground">Total Wickets</div>
            <div className="text-xs text-blue-600">
              Avg: {careerStats.bowlingAverage.toFixed(1)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {careerHighlights.manOfMatchCount}
            </div>
            <div className="text-sm text-muted-foreground">Man of Match</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="grid w-full grid-cols-7">
          <TabsTrigger value="timeline">Career Timeline</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="partnerships">Partnerships</TabsTrigger>
          <TabsTrigger value="positions">Batting Positions</TabsTrigger>
          <TabsTrigger value="achievements">Achievements</TabsTrigger>
          <TabsTrigger value="transfers">Transfers</TabsTrigger>
          <TabsTrigger value="stats">Detailed Stats</TabsTrigger>
        </TabsList>

        {/* Career Timeline */}
        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Calendar className="h-5 w-5" />
                <span>Team History</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {teamTimeline.map((entry, index) => (
                  <div
                    key={index}
                    className="flex items-center space-x-4 p-4 border rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <h3 className="font-semibold">{entry.teamName}</h3>
                        {entry.captaincy && (
                          <Badge variant="default">Captain</Badge>
                        )}
                        <Badge variant="outline">{entry.role}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {entry.tournamentName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(entry.joinedDate).toLocaleDateString()} -
                        {entry.leftDate
                          ? new Date(entry.leftDate).toLocaleDateString()
                          : "Present"}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">
                        {entry.stats.matches} matches
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {entry.stats.runs} runs, {entry.stats.wickets} wickets
                      </div>
                      {entry.stats.manOfMatchAwards > 0 && (
                        <div className="text-xs text-yellow-600">
                          {entry.stats.manOfMatchAwards} MoM awards
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Partnerships */}
        <TabsContent value="partnerships" className="space-y-4">
          <PartnershipAnalysisTab playerId={playerId} />
        </TabsContent>

        {/* Batting Positions */}
        <TabsContent value="positions" className="space-y-4">
          <BattingPositionAnalysisTab playerId={playerId} />
        </TabsContent>

        {/* Performance Trends */}
        <TabsContent value="performance" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Recent Batting Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={recentPerformance}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="match" />
                    <YAxis />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="runs"
                      stroke="#8884d8"
                      strokeWidth={2}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Bowling Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={recentPerformance}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="match" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="wickets" fill="#82ca9d" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          {/* Performance Highlights */}
          <Card>
            <CardHeader>
              <CardTitle>Career Highlights</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {careerHighlights.bestBattingPerformance}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Best Batting
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {careerHighlights.bestBowlingPerformance}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Best Bowling
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {careerHighlights.teamsPlayed}
                  </div>
                  <div className="text-sm text-muted-foreground">Teams</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {careerHighlights.tournamentsPlayed}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Tournaments
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">
                    {careerStats.fours + careerStats.sixes}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Boundaries
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Achievements */}
        <TabsContent value="achievements" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Trophy className="h-5 w-5" />
                <span>Career Achievements</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {achievements.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No achievements recorded yet
                  </p>
                ) : (
                  achievements.map((achievement) => (
                    <div
                      key={achievement.id}
                      className="flex items-center space-x-4 p-3 border rounded-lg"
                    >
                      <div className="flex-shrink-0">
                        <Award
                          className={`h-6 w-6 ${
                            achievement.isMilestone
                              ? "text-yellow-500"
                              : "text-blue-500"
                          }`}
                        />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold">{achievement.title}</h3>
                        <p className="text-sm text-muted-foreground">
                          {achievement.description}
                        </p>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge
                            variant={
                              achievement.isMilestone ? "default" : "secondary"
                            }
                          >
                            {achievement.category}
                          </Badge>
                          {achievement.venue && (
                            <span className="text-xs text-muted-foreground">
                              @ {achievement.venue}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="text-right text-sm text-muted-foreground">
                        {new Date(achievement.date).toLocaleDateString()}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Transfers */}
        <TabsContent value="transfers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>Transfer History</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {transfers.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No transfer history available
                  </p>
                ) : (
                  transfers.map((transfer) => (
                    <div
                      key={transfer.id}
                      className="flex items-center space-x-4 p-3 border rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          {transfer.fromTeam && (
                            <>
                              <span className="font-medium">
                                {transfer.fromTeam.name}
                              </span>
                              <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                            </>
                          )}
                          <span className="font-medium text-green-600">
                            {transfer.toTeam.name}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2 mt-1">
                          <Badge variant="outline">
                            {transfer.transferType}
                          </Badge>
                          {transfer.tournament && (
                            <span className="text-sm text-muted-foreground">
                              {transfer.tournament.name}
                            </span>
                          )}
                        </div>
                        {transfer.reason && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {transfer.reason}
                          </p>
                        )}
                      </div>
                      <div className="text-right">
                        {transfer.auctionPrice && (
                          <div className="text-sm font-medium text-green-600">
                            ₹{transfer.auctionPrice}
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground">
                          {new Date(transfer.transferDate).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Detailed Stats */}
        <TabsContent value="stats" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Batting Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span>Total Runs:</span>
                  <span className="font-medium">{careerStats.totalRuns}</span>
                </div>
                <div className="flex justify-between">
                  <span>Balls Faced:</span>
                  <span className="font-medium">{careerStats.ballsFaced}</span>
                </div>
                <div className="flex justify-between">
                  <span>Strike Rate:</span>
                  <span className="font-medium">
                    {careerStats.strikeRate.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Fours:</span>
                  <span className="font-medium">{careerStats.fours}</span>
                </div>
                <div className="flex justify-between">
                  <span>Sixes:</span>
                  <span className="font-medium">{careerStats.sixes}</span>
                </div>
                <div className="flex justify-between">
                  <span>Boundary %:</span>
                  <span className="font-medium">
                    {careerStats.ballsFaced > 0
                      ? (
                          ((careerStats.fours + careerStats.sixes) /
                            careerStats.ballsFaced) *
                          100
                        ).toFixed(1)
                      : 0}
                    %
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Bowling Statistics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span>Total Wickets:</span>
                  <span className="font-medium">
                    {careerStats.totalWickets}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Balls Bowled:</span>
                  <span className="font-medium">{careerStats.ballsBowled}</span>
                </div>
                <div className="flex justify-between">
                  <span>Economy Rate:</span>
                  <span className="font-medium">
                    {careerStats.economyRate.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Bowling Average:</span>
                  <span className="font-medium">
                    {careerStats.bowlingAverage.toFixed(1)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Maidens:</span>
                  <span className="font-medium">{careerStats.maidens}</span>
                </div>
                <div className="flex justify-between">
                  <span>Strike Rate:</span>
                  <span className="font-medium">
                    {careerStats.totalWickets > 0
                      ? (
                          careerStats.ballsBowled / careerStats.totalWickets
                        ).toFixed(1)
                      : "N/A"}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Partnership Analysis Component
function PartnershipAnalysisTab({ playerId }: { playerId: number }) {
  const [partnershipData, setPartnershipData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPartnershipData();
  }, [playerId]);

  const fetchPartnershipData = async () => {
    try {
      setLoading(true);
      // Get all tournaments for this player
      const tournamentsResponse = await fetch(`/api/player-career?playerId=${playerId}`);
      const playerData = await tournamentsResponse.json();
      
      // Get the current player's name
      const currentPlayerName = playerData.player.name;
      
      const allPartnerships: any[] = [];
      
      // Fetch partnership data for each tournament (without playerId filter)
      for (const tournament of playerData.teamTimeline) {
        try {
          const response = await fetch(`/api/partnership-analysis?tournamentId=${tournament.tournamentId}`);
          if (response.ok) {
            const data = await response.json();
            // Filter partnerships that include the current player by name
            const playerPartnerships = data.topPartnerships.filter((p: any) => 
              p.player1Name === currentPlayerName || p.player2Name === currentPlayerName
            );
            allPartnerships.push(...playerPartnerships.map((p: any) => ({
              ...p,
              tournamentName: tournament.tournamentName
            })));
          }
        } catch (error) {
          console.error(`Error fetching partnerships for ${tournament.tournamentName}:`, error);
        }
      }

      // Calculate partnership chemistry
      const partnershipMap = new Map();
      allPartnerships.forEach(partnership => {
        const partnerName = partnership.player1Name === currentPlayerName ? partnership.player2Name : partnership.player1Name;
        const partnerId = partnership.player1Name === currentPlayerName ? partnership.player2Id : partnership.player1Id;
        
        if (!partnershipMap.has(partnerName)) {
          partnershipMap.set(partnerName, {
            partnerId,
            partnerName,
            partnerships: 0,
            totalRuns: 0,
            highestPartnership: 0,
            tournaments: new Set()
          });
        }
        
        const partnerData = partnershipMap.get(partnerName);
        partnerData.partnerships++;
        partnerData.totalRuns += partnership.runs;
        partnerData.highestPartnership = Math.max(partnerData.highestPartnership, partnership.runs);
        partnerData.tournaments.add(partnership.tournamentName);
      });

      const partnershipChemistry = Array.from(partnershipMap.values())
        .map(partner => ({
          ...partner,
          averagePartnership: partner.totalRuns / partner.partnerships,
          tournaments: Array.from(partner.tournaments)
        }))
        .sort((a, b) => b.totalRuns - a.totalRuns);

      setPartnershipData({
        allPartnerships: allPartnerships.sort((a, b) => b.runs - a.runs),
        partnershipChemistry,
        totalPartnerships: allPartnerships.length,
        currentPlayerName
      });
    } catch (error) {
      console.error('Error fetching partnership data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!partnershipData) {
    return (
      <div className="text-center text-muted-foreground py-8">
        No partnership data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Partnership Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{partnershipData.totalPartnerships}</div>
            <div className="text-sm text-muted-foreground">Total Partnerships</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{partnershipData.partnershipChemistry.length}</div>
            <div className="text-sm text-muted-foreground">Different Partners</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {partnershipData.allPartnerships.length > 0 ? partnershipData.allPartnerships[0].runs : 0}
            </div>
            <div className="text-sm text-muted-foreground">Highest Partnership</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {partnershipData.totalPartnerships > 0 ? 
                (partnershipData.allPartnerships.reduce((sum: number, p: any) => sum + p.runs, 0) / partnershipData.totalPartnerships).toFixed(1) : 0}
            </div>
            <div className="text-sm text-muted-foreground">Average Partnership</div>
          </CardContent>
        </Card>
      </div>

      {/* Partnership Chemistry */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Users className="h-5 w-5" />
            <span>Partnership Chemistry</span>
          </CardTitle>
          <CardDescription>
            Players you've batted with most successfully
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {partnershipData.partnershipChemistry.slice(0, 8).map((partner: any, index: number) => (
              <div key={partner.partnerId} className="flex items-center space-x-4 p-4 border rounded-lg">
                <div className="flex-shrink-0">
                  <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-bold">
                    {index + 1}
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold">{partner.partnerName}</h3>
                  <div className="flex items-center space-x-4 mt-1 text-sm text-muted-foreground">
                    <span>{partner.partnerships} partnerships</span>
                    <span>Avg: {partner.averagePartnership.toFixed(1)}</span>
                    <span>Best: {partner.highestPartnership}</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {partner.tournaments.map((tournament: string) => (
                      <Badge key={tournament} variant="outline" className="text-xs">
                        {tournament}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-bold text-primary">{partner.totalRuns}</div>
                  <div className="text-sm text-muted-foreground">total runs</div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Top Partnerships */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Trophy className="h-5 w-5" />
            <span>Best Partnerships</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {partnershipData.allPartnerships.slice(0, 10).map((partnership: any, index: number) => {
              const currentPlayerName = partnershipData.currentPlayerName;
              const partnerName = partnership.player1Name === currentPlayerName ? partnership.player2Name : partnership.player1Name;
              
              return (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-medium">vs {partnerName}</span>
                      <Badge variant="outline">{partnership.tournamentName}</Badge>
                      <Badge variant="secondary">{partnership.phase}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      Match {partnership.matchNumber} • {partnership.teamName}
                      {partnership.venue && ` • ${partnership.venue}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold">{partnership.runs}</div>
                    <div className="text-xs text-muted-foreground">
                      SR: {partnership.strikeRate.toFixed(1)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Batting Position Analysis Component
function BattingPositionAnalysisTab({ playerId }: { playerId: number }) {
  const [positionData, setPositionData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPositionData();
  }, [playerId]);

  const fetchPositionData = async () => {
    try {
      setLoading(true);
      // Get all tournaments for this player
      const tournamentsResponse = await fetch(`/api/player-career?playerId=${playerId}`);
      const playerData = await tournamentsResponse.json();
      
      const allPositionStats: any[] = [];
      
      // Get the current player's name
      const currentPlayerName = playerData.player.name;
      
      // Fetch position data for each tournament
      for (const tournament of playerData.teamTimeline) {
        try {
          const response = await fetch(`/api/batting-position-analysis?tournamentId=${tournament.tournamentId}`);
          if (response.ok) {
            const data = await response.json();
            // Filter position stats for the current player by name
            const playerPositionStats = data.playerPositionStats.filter((p: any) => 
              p.playerName === currentPlayerName
            );
            allPositionStats.push(...playerPositionStats.map((p: any) => ({
              ...p,
              tournamentName: tournament.tournamentName
            })));
          }
        } catch (error) {
          console.error(`Error fetching position data for ${tournament.tournamentName}:`, error);
        }
      }

      // Aggregate position stats
      const positionMap = new Map();
      allPositionStats.forEach(stat => {
        if (!positionMap.has(stat.position)) {
          positionMap.set(stat.position, {
            position: stat.position,
            totalMatches: 0,
            totalRuns: 0,
            totalBalls: 0,
            totalFours: 0,
            totalSixes: 0,
            highestScore: 0,
            tournaments: new Set(),
            matchScores: []
          });
        }
        
        const posData = positionMap.get(stat.position);
        posData.totalMatches += stat.matches;
        posData.totalRuns += stat.totalRuns;
        posData.totalBalls += stat.totalBalls;
        posData.totalFours += stat.totalFours;
        posData.totalSixes += stat.totalSixes;
        posData.highestScore = Math.max(posData.highestScore, stat.highestScore);
        posData.tournaments.add(stat.tournamentName);
        posData.matchScores.push(...stat.matchScores || []);
      });

      const aggregatedPositions = Array.from(positionMap.values())
        .map(pos => ({
          ...pos,
          average: pos.totalMatches > 0 ? pos.totalRuns / pos.totalMatches : 0,
          strikeRate: pos.totalBalls > 0 ? (pos.totalRuns / pos.totalBalls) * 100 : 0,
          boundaryPercentage: pos.totalBalls > 0 ? ((pos.totalFours + pos.totalSixes) / pos.totalBalls) * 100 : 0,
          tournaments: Array.from(pos.tournaments)
        }))
        .sort((a, b) => b.totalRuns - a.totalRuns);

      // Find best position
      const bestPosition = aggregatedPositions.reduce((best, current) => {
        const bestScore = (best.average * 0.4) + (best.strikeRate * 0.3) + (best.totalMatches * 0.3);
        const currentScore = (current.average * 0.4) + (current.strikeRate * 0.3) + (current.totalMatches * 0.3);
        return currentScore > bestScore ? current : best;
      }, aggregatedPositions[0]);

      setPositionData({
        positions: aggregatedPositions,
        bestPosition,
        totalPositions: aggregatedPositions.length
      });
    } catch (error) {
      console.error('Error fetching position data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!positionData) {
    return (
      <div className="text-center text-muted-foreground py-8">
        No batting position data available
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Position Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{positionData.totalPositions}</div>
            <div className="text-sm text-muted-foreground">Positions Played</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">{positionData.bestPosition?.position || 'N/A'}</div>
            <div className="text-sm text-muted-foreground">Best Position</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {positionData.bestPosition?.average.toFixed(1) || '0.0'}
            </div>
            <div className="text-sm text-muted-foreground">Best Average</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-2xl font-bold">
              {positionData.positions.reduce((sum: number, p: any) => sum + p.totalMatches, 0)}
            </div>
            <div className="text-sm text-muted-foreground">Total Matches</div>
          </CardContent>
        </Card>
      </div>

      {/* Best Position Recommendation */}
      {positionData.bestPosition && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Target className="h-5 w-5 text-green-500" />
              <span>Recommended Batting Position</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="p-4 bg-green-50 rounded-lg border border-green-200">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-lg font-semibold text-green-900">
                  Position #{positionData.bestPosition.position}
                </h3>
                <Badge variant="default" className="bg-green-600">Best Performance</Badge>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="font-medium text-green-800">{positionData.bestPosition.totalMatches}</div>
                  <div className="text-green-600">Matches</div>
                </div>
                <div>
                  <div className="font-medium text-green-800">{positionData.bestPosition.average.toFixed(1)}</div>
                  <div className="text-green-600">Average</div>
                </div>
                <div>
                  <div className="font-medium text-green-800">{positionData.bestPosition.strikeRate.toFixed(1)}</div>
                  <div className="text-green-600">Strike Rate</div>
                </div>
                <div>
                  <div className="font-medium text-green-800">{positionData.bestPosition.highestScore}</div>
                  <div className="text-green-600">Highest Score</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Position Performance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <BarChart3 className="h-5 w-5" />
            <span>Performance by Position</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {positionData.positions.map((position: any) => (
              <div key={position.position} className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">Position #{position.position}</h3>
                  <div className="flex space-x-2">
                    {position.position === positionData.bestPosition?.position && (
                      <Badge variant="default" className="bg-green-600">Best</Badge>
                    )}
                    <Badge variant="outline">{position.totalMatches} matches</Badge>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-3">
                  <div className="text-center">
                    <div className="text-lg font-bold">{position.totalRuns}</div>
                    <div className="text-xs text-muted-foreground">Runs</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold">{position.average.toFixed(1)}</div>
                    <div className="text-xs text-muted-foreground">Average</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold">{position.strikeRate.toFixed(1)}</div>
                    <div className="text-xs text-muted-foreground">Strike Rate</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold">{position.highestScore}</div>
                    <div className="text-xs text-muted-foreground">Highest</div>
                  </div>
                  <div className="text-center">
                    <div className="text-lg font-bold">{position.boundaryPercentage.toFixed(1)}%</div>
                    <div className="text-xs text-muted-foreground">Boundaries</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {position.tournaments.map((tournament: string) => (
                    <Badge key={tournament} variant="outline" className="text-xs">
                      {tournament}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
