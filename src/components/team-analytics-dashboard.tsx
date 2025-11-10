"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart as ReBarChart,
  Line,
  LineChart,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Minus,
  Target,
  MapPin,
  Users,
  Calendar,
  Award,
  BarChart,
  Loader2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Player Analytics Component
interface PlayerAnalyticsSectionProps {
  teamId: number;
  teamName: string;
}

interface HistoricalPlayerStats {
  playerId: number;
  playerName: string;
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
  bestBattingScore?: number;
  bestBowlingFigures?: string;
  matchOfTheBestPerformance?: string;
}

function PlayerAnalyticsSection({ teamId, teamName }: PlayerAnalyticsSectionProps) {
  const [playerStats, setPlayerStats] = useState<HistoricalPlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetchPlayerStats();
  }, [teamId]);

  const fetchPlayerStats = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/teams/${teamId}/players/stats`);
      if (!response.ok) throw new Error('Failed to fetch player stats');
      
      const data = await response.json();
      setPlayerStats(data);
    } catch (error) {
      console.error('Error fetching player stats:', error);
      toast({
        title: "Error",
        description: "Failed to fetch player statistics",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin" />
        <span className="ml-2">Loading player analytics...</span>
      </div>
    );
  }

  // Calculate top performers
  const topBatsmen = [...playerStats]
    .filter(p => p.runs > 0)
    .sort((a, b) => b.runs - a.runs)
    .slice(0, 3);

  const topBowlers = [...playerStats]
    .filter(p => p.wickets > 0)
    .sort((a, b) => b.wickets - a.wickets)
    .slice(0, 3);

  const topAllRounders = [...playerStats]
    .filter(p => p.runs > 0 && p.wickets > 0)
    .sort((a, b) => (b.runs + b.wickets * 20) - (a.runs + a.wickets * 20))
    .slice(0, 3);

  // Best individual performances
  const bestBattingInMatch = [...playerStats]
    .filter(p => p.bestBattingScore && p.bestBattingScore > 0)
    .sort((a, b) => (b.bestBattingScore || 0) - (a.bestBattingScore || 0))
    .slice(0, 1)[0];

  const bestBowlingInMatch = [...playerStats]
    .filter(p => p.bestBowlingFigures)
    .sort((a, b) => {
      const aWickets = parseInt(a.bestBowlingFigures?.split('/')[0] || '0');
      const bWickets = parseInt(b.bestBowlingFigures?.split('/')[0] || '0');
      return bWickets - aWickets;
    })
    .slice(0, 1)[0];

  return (
    <div className="space-y-6">
      {/* Top 3 Players by Category */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-orange-500" />
              Top Batsmen (All-Time)
            </CardTitle>
            <CardDescription>Highest run scorers for {teamName}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topBatsmen.map((player, idx) => (
              <div key={player.playerId} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-orange-500 text-white flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{player.playerName}</p>
                    <p className="text-sm text-muted-foreground">{player.matches} matches</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-orange-600">{player.runs}</p>
                  <p className="text-xs text-muted-foreground">runs</p>
                </div>
              </div>
            ))}
            {topBatsmen.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No batting data available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-500" />
              Top Bowlers (All-Time)
            </CardTitle>
            <CardDescription>Highest wicket takers for {teamName}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topBowlers.map((player, idx) => (
              <div key={player.playerId} className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-purple-500 text-white flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{player.playerName}</p>
                    <p className="text-sm text-muted-foreground">{player.matches} matches</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-purple-600">{player.wickets}</p>
                  <p className="text-xs text-muted-foreground">wickets</p>
                </div>
              </div>
            ))}
            {topBowlers.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No bowling data available</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-green-500" />
              Top All-Rounders
            </CardTitle>
            <CardDescription>Best overall performers for {teamName}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topAllRounders.map((player, idx) => (
              <div key={player.playerId} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-full bg-green-500 text-white flex items-center justify-center text-sm font-bold">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-semibold">{player.playerName}</p>
                    <p className="text-sm text-muted-foreground">{player.matches} matches</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-green-600">{player.runs}R/{player.wickets}W</p>
                  <p className="text-xs text-muted-foreground">runs/wickets</p>
                </div>
              </div>
            ))}
            {topAllRounders.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">No all-rounder data available</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Best Individual Performances */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="bg-gradient-to-br from-orange-50 to-red-50 border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-orange-600" />
              Best Batting Performance
            </CardTitle>
            <CardDescription>Highest individual score in a match</CardDescription>
          </CardHeader>
          <CardContent>
            {bestBattingInMatch ? (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-4xl font-bold text-orange-600 mb-2">
                    {bestBattingInMatch.bestBattingScore}
                  </div>
                  <div className="text-lg font-semibold text-orange-800">
                    {bestBattingInMatch.playerName}
                  </div>
                  <div className="text-sm text-orange-600">
                    {bestBattingInMatch.matchOfTheBestPerformance || 'Match details not available'}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-orange-600">{bestBattingInMatch.runs}</div>
                    <div className="text-xs text-orange-500">Total Runs</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-orange-600">{bestBattingInMatch.strikeRate.toFixed(1)}</div>
                    <div className="text-xs text-orange-500">Strike Rate</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Trophy className="w-12 h-12 text-orange-300 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No batting performance data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-indigo-50 border-purple-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="w-5 h-5 text-purple-600" />
              Best Bowling Performance
            </CardTitle>
            <CardDescription>Best bowling figures in a match</CardDescription>
          </CardHeader>
          <CardContent>
            {bestBowlingInMatch ? (
              <div className="space-y-4">
                <div className="text-center">
                  <div className="text-4xl font-bold text-purple-600 mb-2">
                    {bestBowlingInMatch.bestBowlingFigures}
                  </div>
                  <div className="text-lg font-semibold text-purple-800">
                    {bestBowlingInMatch.playerName}
                  </div>
                  <div className="text-sm text-purple-600">
                    {bestBowlingInMatch.matchOfTheBestPerformance || 'Match details not available'}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold text-purple-600">{bestBowlingInMatch.wickets}</div>
                    <div className="text-xs text-purple-500">Total Wickets</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-purple-600">{bestBowlingInMatch.economyRate.toFixed(2)}</div>
                    <div className="text-xs text-purple-500">Economy Rate</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8">
                <Target className="w-12 h-12 text-purple-300 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No bowling performance data available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* All Players Statistics Table */}
      <Card>
        <CardHeader>
          <CardTitle>Complete Player Statistics</CardTitle>
          <CardDescription>All players who have represented {teamName} across tournaments</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Player</TableHead>
                <TableHead>Matches</TableHead>
                <TableHead>Runs</TableHead>
                <TableHead>Avg</TableHead>
                <TableHead>SR</TableHead>
                <TableHead>Wickets</TableHead>
                <TableHead>Econ</TableHead>
                <TableHead>Best Batting</TableHead>
                <TableHead>Best Bowling</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {playerStats.map((player) => (
                <TableRow key={player.playerId}>
                  <TableCell className="font-medium">{player.playerName}</TableCell>
                  <TableCell>{player.matches}</TableCell>
                  <TableCell>{player.runs}</TableCell>
                  <TableCell>{player.matches > 0 ? (player.runs / player.matches).toFixed(1) : '0.0'}</TableCell>
                  <TableCell>{player.strikeRate.toFixed(1)}</TableCell>
                  <TableCell>{player.wickets}</TableCell>
                  <TableCell>{player.economyRate.toFixed(2)}</TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {player.bestBattingScore || 'N/A'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {player.bestBowlingFigures || 'N/A'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {playerStats.length === 0 && (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No player statistics available</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface TeamHistory {
  id: number;
  teamId: number;
  team: {
    id: number;
    name: string;
    logo?: string;
  };
  totalTournaments: number;
  totalMatches: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  winPercentage: number;
  averageNetRunRate: number;
  totalRunsScored: number;
  totalRunsConceded: number;
  tournamentsWon: number;
  finalsReached: number;
  playoffsReached: number;
  highestTeamTotal: number;
  lowestTeamTotal?: number;
  bestNetRunRate: number;
  worstNetRunRate: number;
  firstTournament?: Date;
  lastTournament?: Date;
  tournamentHistories: TournamentHistory[];
  headToHeadRecords: HeadToHeadRecord[];
  venueRecords: VenueRecord[];
}

interface TournamentHistory {
  id: number;
  tournament: {
    id: string;
    name: string;
    createdDate: Date;
  };
  position?: number;
  points: number;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  netRunRate: number;
  result?: string;
}

interface HeadToHeadRecord {
  id: number;
  opponent: {
    id: number;
    name: string;
    logo?: string;
  };
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  winPercentage: number;
  recentForm?: string;
  lastResult?: string;
}

interface VenueRecord {
  id: number;
  venue: string;
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  winPercentage: number;
  averageScore: number;
  averageConceded: number;
  highestScore: number;
  lowestScore?: number;
}

interface TeamAnalytics {
  teamId: number;
  teamName: string;
  value: number;
  totalMatches: number;
  totalWins: number;
  tournaments: number;
  trend: 'improving' | 'declining' | 'stable';
}

interface TeamAnalyticsDashboardProps {
  teamId: number;
  teamName: string;
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

const getTrendIcon = (trend: string) => {
  switch (trend) {
    case 'improving':
      return <TrendingUp className="w-4 h-4 text-green-500" />;
    case 'declining':
      return <TrendingDown className="w-4 h-4 text-red-500" />;
    default:
      return <Minus className="w-4 h-4 text-gray-500" />;
  }
};

const getTrendColor = (trend: string) => {
  switch (trend) {
    case 'improving':
      return 'text-green-600 bg-green-50';
    case 'declining':
      return 'text-red-600 bg-red-50';
    default:
      return 'text-gray-600 bg-gray-50';
  }
};

export default function TeamAnalyticsDashboard({ teamId, teamName }: TeamAnalyticsDashboardProps) {
  const [teamHistory, setTeamHistory] = useState<TeamHistory | null>(null);
  const [analytics, setAnalytics] = useState<TeamAnalytics[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMetric, setSelectedMetric] = useState('winPercentage');
  const [selectedTimeframe, setSelectedTimeframe] = useState('all');
  const { toast } = useToast();

  useEffect(() => {
    fetchTeamHistory();
  }, [teamId]);

  useEffect(() => {
    if (teamHistory) {
      fetchAnalytics();
    }
  }, [selectedMetric, selectedTimeframe, teamHistory]);

  const fetchTeamHistory = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/teams/${teamId}/history`);
      if (!response.ok) throw new Error('Failed to fetch team history');
      
      const data = await response.json();
      setTeamHistory(data);
    } catch (error) {
      console.error('Error fetching team history:', error);
      toast({
        title: "Error",
        description: "Failed to fetch team history",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const fetchAnalytics = async () => {
    try {
      const response = await fetch(
        `/api/teams/analytics?teamIds=${teamId}&metric=${selectedMetric}&timeframe=${selectedTimeframe}`
      );
      if (!response.ok) throw new Error('Failed to fetch analytics');
      
      const data = await response.json();
      setAnalytics(data.data);
    } catch (error) {
      console.error('Error fetching analytics:', error);
    }
  };

  const refreshData = async () => {
    try {
      setLoading(true);
      
      // Recalculate team history
      await fetch(`/api/teams/${teamId}/history`, { method: 'POST' });
      
      // Recalculate venue records
      await fetch(`/api/teams/${teamId}/venues`, { method: 'POST' });
      
      // Refresh data
      await fetchTeamHistory();
      
      toast({
        title: "Success",
        description: "Team data refreshed successfully",
      });
    } catch (error) {
      console.error('Error refreshing data:', error);
      toast({
        title: "Error",
        description: "Failed to refresh team data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading && !teamHistory) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin" />
        <span className="ml-2">Loading team analytics...</span>
      </div>
    );
  }

  if (!teamHistory) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <p className="text-muted-foreground">No team history found</p>
          <Button onClick={refreshData} className="mt-4">
            Initialize Team History
          </Button>
        </CardContent>
      </Card>
    );
  }

  const performanceData = teamHistory.tournamentHistories.slice(0, 10).reverse().map(th => ({
    tournament: th.tournament.name.substring(0, 10) + '...',
    winPercentage: th.matchesPlayed > 0 ? (th.matchesWon / th.matchesPlayed) * 100 : 0,
    netRunRate: th.netRunRate,
    points: th.points,
  }));

  const venuePerformanceData = teamHistory.venueRecords.map(vr => ({
    venue: vr.venue,
    winPercentage: vr.winPercentage,
    matches: vr.matchesPlayed,
  }));

  const headToHeadData = teamHistory.headToHeadRecords.slice(0, 5).map(h2h => ({
    opponent: h2h.opponent.name,
    winPercentage: h2h.winPercentage,
    matches: h2h.matchesPlayed,
    form: h2h.recentForm,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{teamName} Analytics</h1>
          <p className="text-muted-foreground">
            Complete performance analysis across all tournaments
          </p>
        </div>
        <Button onClick={refreshData} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
          Refresh Data
        </Button>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Tournaments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamHistory.totalTournaments}</div>
            <p className="text-xs text-muted-foreground">
              {teamHistory.tournamentsWon} won, {teamHistory.finalsReached} finals
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Win Percentage</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamHistory.winPercentage.toFixed(1)}%</div>
            <p className="text-xs text-muted-foreground">
              {teamHistory.matchesWon}W-{teamHistory.matchesLost}L-{teamHistory.matchesTied}T
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Average NRR</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {teamHistory.averageNetRunRate > 0 ? '+' : ''}
              {teamHistory.averageNetRunRate.toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              Best: {teamHistory.bestNetRunRate.toFixed(2)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Highest Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{teamHistory.highestTeamTotal}</div>
            <p className="text-xs text-muted-foreground">
              Lowest: {teamHistory.lowestTeamTotal || 'N/A'}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="performance" className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="head-to-head">Head-to-Head</TabsTrigger>
          <TabsTrigger value="players">Player Analytics</TabsTrigger>
          <TabsTrigger value="venues">Venues</TabsTrigger>
          <TabsTrigger value="tournaments">Tournaments</TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-4">
          <div className="flex gap-4 mb-4">
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="winPercentage">Win Percentage</SelectItem>
                <SelectItem value="averageScore">Average Score</SelectItem>
                <SelectItem value="netRunRate">Net Run Rate</SelectItem>
                <SelectItem value="consistency">Consistency</SelectItem>
              </SelectContent>
            </Select>

            <Select value={selectedTimeframe} onValueChange={setSelectedTimeframe}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="recent">Recent (Last 5)</SelectItem>
                <SelectItem value="lastYear">Last Year</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tournament Performance Trend</CardTitle>
                <CardDescription>Win percentage across recent tournaments</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    winPercentage: {
                      label: "Win %",
                      color: "hsl(var(--chart-1))",
                    },
                  }}
                  className="h-[300px]"
                >
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="tournament" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line 
                      type="monotone" 
                      dataKey="winPercentage" 
                      stroke="var(--color-winPercentage)" 
                      strokeWidth={2}
                    />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Net Run Rate Trend</CardTitle>
                <CardDescription>NRR performance across tournaments</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    netRunRate: {
                      label: "NRR",
                      color: "hsl(var(--chart-2))",
                    },
                  }}
                  className="h-[300px]"
                >
                  <ReBarChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="tournament" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="netRunRate" fill="var(--color-netRunRate)" />
                  </ReBarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="head-to-head" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Head-to-Head Records</CardTitle>
              <CardDescription>Performance against other teams</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Opponent</TableHead>
                    <TableHead>Matches</TableHead>
                    <TableHead>Win %</TableHead>
                    <TableHead>Recent Form</TableHead>
                    <TableHead>Last Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamHistory.headToHeadRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          {record.opponent.logo && (
                            <img
                              src={record.opponent.logo}
                              alt={record.opponent.name}
                              className="w-6 h-6 rounded"
                            />
                          )}
                          {record.opponent.name}
                        </div>
                      </TableCell>
                      <TableCell>{record.matchesPlayed}</TableCell>
                      <TableCell>
                        <Badge variant={record.winPercentage >= 50 ? "default" : "secondary"}>
                          {record.winPercentage.toFixed(1)}%
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {record.recentForm?.split('').map((result, index) => (
                            <Badge
                              key={index}
                              variant={
                                result === 'W' ? "default" : 
                                result === 'L' ? "destructive" : 
                                result === 'T' ? "secondary" : "outline"
                              }
                              className="w-6 h-6 p-0 flex items-center justify-center text-xs"
                            >
                              {result}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            record.lastResult === 'won' ? "default" :
                            record.lastResult === 'lost' ? "destructive" : 
                            record.lastResult === 'tied' ? "secondary" : "outline"
                          }
                        >
                          {record.lastResult || 'N/A'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="players" className="space-y-4">
          <PlayerAnalyticsSection teamId={teamId} teamName={teamName} />
        </TabsContent>

        <TabsContent value="venues" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Venue Performance</CardTitle>
                <CardDescription>Win percentage at different venues</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer
                  config={{
                    winPercentage: {
                      label: "Win %",
                      color: "hsl(var(--chart-3))",
                    },
                  }}
                  className="h-[300px]"
                >
                  <ReBarChart data={venuePerformanceData} layout="horizontal">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="venue" type="category" width={80} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="winPercentage" fill="var(--color-winPercentage)" />
                  </ReBarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Venue Records</CardTitle>
                <CardDescription>Detailed performance at each venue</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Venue</TableHead>
                      <TableHead>Matches</TableHead>
                      <TableHead>Win %</TableHead>
                      <TableHead>Avg Score</TableHead>
                      <TableHead>Highest</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {teamHistory.venueRecords.slice(0, 10).map((record) => (
                      <TableRow key={record.id}>
                        <TableCell className="font-medium">{record.venue}</TableCell>
                        <TableCell>{record.matchesPlayed}</TableCell>
                        <TableCell>
                          <Badge variant={record.winPercentage >= 50 ? "default" : "secondary"}>
                            {record.winPercentage.toFixed(1)}%
                          </Badge>
                        </TableCell>
                        <TableCell>{record.averageScore}</TableCell>
                        <TableCell className="font-semibold">{record.highestScore}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="tournaments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tournament History</CardTitle>
              <CardDescription>Performance in each tournament</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tournament</TableHead>
                    <TableHead>Matches</TableHead>
                    <TableHead>Record</TableHead>
                    <TableHead>Points</TableHead>
                    <TableHead>NRR</TableHead>
                    <TableHead>Result</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teamHistory.tournamentHistories.map((tournament) => (
                    <TableRow key={tournament.id}>
                      <TableCell className="font-medium">
                        {tournament.tournament.name}
                      </TableCell>
                      <TableCell>{tournament.matchesPlayed}</TableCell>
                      <TableCell>
                        {tournament.matchesWon}-{tournament.matchesLost}-{tournament.matchesTied}
                      </TableCell>
                      <TableCell>{tournament.points}</TableCell>
                      <TableCell>
                        <span className={tournament.netRunRate >= 0 ? "text-green-600" : "text-red-600"}>
                          {tournament.netRunRate > 0 ? '+' : ''}{tournament.netRunRate.toFixed(2)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={
                          tournament.result === 'winner' ? "default" :
                          tournament.result === 'runner-up' ? "secondary" : "outline"
                        }>
                          {tournament.result || 'Group Stage'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}