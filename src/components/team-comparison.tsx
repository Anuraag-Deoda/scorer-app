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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  Trophy,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  Target,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Team {
  id: number;
  name: string;
  logo?: string;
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

interface ComparisonData {
  metric: string;
  timeframe: string;
  data: TeamAnalytics[];
}

interface TeamComparisonProps {
  availableTeams: Team[];
}

const METRICS = [
  { value: 'winPercentage', label: 'Win Percentage' },
  { value: 'averageScore', label: 'Average Score' },
  { value: 'netRunRate', label: 'Net Run Rate' },
  { value: 'consistency', label: 'Consistency' },
];

const TIMEFRAMES = [
  { value: 'all', label: 'All Time' },
  { value: 'recent', label: 'Recent (Last 5)' },
  { value: 'lastYear', label: 'Last Year' },
];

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

export default function TeamComparison({ availableTeams }: TeamComparisonProps) {
  const [selectedTeams, setSelectedTeams] = useState<number[]>([]);
  const [selectedMetric, setSelectedMetric] = useState('winPercentage');
  const [selectedTimeframe, setSelectedTimeframe] = useState('all');
  const [comparisonData, setComparisonData] = useState<ComparisonData | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (selectedTeams.length > 0) {
      fetchComparisonData();
    }
  }, [selectedTeams, selectedMetric, selectedTimeframe]);

  const fetchComparisonData = async () => {
    if (selectedTeams.length === 0) return;

    try {
      setLoading(true);
      const response = await fetch(
        `/api/teams/analytics?teamIds=${selectedTeams.join(',')}&metric=${selectedMetric}&timeframe=${selectedTimeframe}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch comparison data');
      
      const data = await response.json();
      setComparisonData(data);
    } catch (error) {
      console.error('Error fetching comparison data:', error);
      toast({
        title: "Error",
        description: "Failed to fetch comparison data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const addTeam = (teamId: string) => {
    const id = parseInt(teamId);
    if (!selectedTeams.includes(id) && selectedTeams.length < 6) {
      setSelectedTeams([...selectedTeams, id]);
    }
  };

  const removeTeam = (teamId: number) => {
    setSelectedTeams(selectedTeams.filter(id => id !== teamId));
  };

  const getTeamName = (teamId: number) => {
    return availableTeams.find(team => team.id === teamId)?.name || 'Unknown Team';
  };

  const getTeamLogo = (teamId: number) => {
    return availableTeams.find(team => team.id === teamId)?.logo;
  };

  // Prepare radar chart data
  const radarData = selectedTeams.length > 0 && comparisonData ? 
    ['Win %', 'Avg Score', 'NRR', 'Consistency', 'Tournaments'].map(metric => {
      const dataPoint: any = { metric };
      comparisonData.data.forEach(team => {
        dataPoint[team.teamName] = team.value;
      });
      return dataPoint;
    }) : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Team Comparison</h1>
        <p className="text-muted-foreground">
          Compare performance metrics across multiple teams
        </p>
      </div>

      {/* Team Selection */}
      <Card>
        <CardHeader>
          <CardTitle>Select Teams to Compare</CardTitle>
          <CardDescription>
            Choose up to 6 teams for comparison analysis
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {selectedTeams.map(teamId => (
              <Badge key={teamId} variant="default" className="flex items-center gap-2">
                {getTeamLogo(teamId) && (
                  <img
                    src={getTeamLogo(teamId)}
                    alt={getTeamName(teamId)}
                    className="w-4 h-4 rounded"
                  />
                )}
                {getTeamName(teamId)}
                <button
                  onClick={() => removeTeam(teamId)}
                  className="ml-1 hover:bg-white/20 rounded-full p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </Badge>
            ))}
          </div>

          {selectedTeams.length < 6 && (
            <Select onValueChange={addTeam}>
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Add team to comparison" />
              </SelectTrigger>
              <SelectContent>
                {availableTeams
                  .filter(team => !selectedTeams.includes(team.id))
                  .map(team => (
                    <SelectItem key={team.id} value={team.id.toString()}>
                      <div className="flex items-center gap-2">
                        {team.logo && (
                          <img
                            src={team.logo}
                            alt={team.name}
                            className="w-4 h-4 rounded"
                          />
                        )}
                        {team.name}
                      </div>
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {selectedTeams.length > 0 && (
        <>
          {/* Filters */}
          <div className="flex gap-4">
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {METRICS.map(metric => (
                  <SelectItem key={metric.value} value={metric.value}>
                    {metric.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTimeframe} onValueChange={setSelectedTimeframe}>
              <SelectTrigger className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIMEFRAMES.map(timeframe => (
                  <SelectItem key={timeframe.value} value={timeframe.value}>
                    {timeframe.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin" />
              <span className="ml-2">Loading comparison data...</span>
            </div>
          ) : comparisonData ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Bar Chart Comparison */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    {METRICS.find(m => m.value === selectedMetric)?.label} Comparison
                  </CardTitle>
                  <CardDescription>
                    {TIMEFRAMES.find(t => t.value === selectedTimeframe)?.label} performance
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer
                    config={{
                      value: {
                        label: METRICS.find(m => m.value === selectedMetric)?.label,
                        color: "hsl(var(--chart-1))",
                      },
                    }}
                    className="h-[300px]"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={comparisonData.data}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="teamName" 
                          angle={-45}
                          textAnchor="end"
                          height={80}
                        />
                        <YAxis />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Bar dataKey="value" fill="var(--color-value)" />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </CardContent>
              </Card>

              {/* Detailed Comparison Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Detailed Comparison</CardTitle>
                  <CardDescription>
                    Complete statistics for selected teams
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Team</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>Matches</TableHead>
                        <TableHead>Wins</TableHead>
                        <TableHead>Trend</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonData.data.map((team) => (
                        <TableRow key={team.teamId}>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {getTeamLogo(team.teamId) && (
                                <img
                                  src={getTeamLogo(team.teamId)}
                                  alt={team.teamName}
                                  className="w-5 h-5 rounded"
                                />
                              )}
                              {team.teamName}
                            </div>
                          </TableCell>
                          <TableCell className="font-semibold">
                            {selectedMetric === 'winPercentage' ? `${team.value.toFixed(1)}%` :
                             selectedMetric === 'netRunRate' ? (team.value > 0 ? '+' : '') + team.value.toFixed(2) :
                             team.value.toFixed(1)}
                          </TableCell>
                          <TableCell>{team.totalMatches}</TableCell>
                          <TableCell>{team.totalWins}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {getTrendIcon(team.trend)}
                              <span className={`text-xs px-2 py-1 rounded ${getTrendColor(team.trend)}`}>
                                {team.trend}
                              </span>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          ) : null}

          {/* Summary Cards */}
          {comparisonData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Best Performer</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-yellow-500" />
                    <div>
                      <div className="font-semibold">{comparisonData.data[0]?.teamName}</div>
                      <div className="text-sm text-muted-foreground">
                        {selectedMetric === 'winPercentage' ? `${comparisonData.data[0]?.value.toFixed(1)}%` :
                         selectedMetric === 'netRunRate' ? (comparisonData.data[0]?.value > 0 ? '+' : '') + comparisonData.data[0]?.value.toFixed(2) :
                         comparisonData.data[0]?.value.toFixed(1)}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Most Experienced</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-500" />
                    <div>
                      <div className="font-semibold">
                        {comparisonData.data.reduce((prev, current) => 
                          prev.totalMatches > current.totalMatches ? prev : current
                        ).teamName}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {comparisonData.data.reduce((prev, current) => 
                          prev.totalMatches > current.totalMatches ? prev : current
                        ).totalMatches} matches
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Most Improving</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-green-500" />
                    <div>
                      <div className="font-semibold">
                        {comparisonData.data.find(team => team.trend === 'improving')?.teamName || 'None'}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        {comparisonData.data.filter(team => team.trend === 'improving').length} improving
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}