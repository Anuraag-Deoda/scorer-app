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
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="timeline">Career Timeline</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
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
