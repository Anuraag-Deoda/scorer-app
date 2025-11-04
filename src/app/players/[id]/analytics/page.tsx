"use client";

import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlayerCareerAnalytics } from '@/components/player-career-analytics';
import { ArrowLeft, Download, Filter, Calendar, TrendingUp } from 'lucide-react';
import Link from 'next/link';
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
  ScatterChart,
  Scatter,
  PieChart,
  Pie,
  Cell
} from 'recharts';

interface PlayerAnalyticsPageProps {}

export default function PlayerAnalyticsPage({}: PlayerAnalyticsPageProps) {
  const params = useParams();
  const playerId = parseInt(params.id as string);
  
  const [player, setPlayer] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState('all');
  const [comparisonMode, setComparisonMode] = useState(false);

  useEffect(() => {
    if (playerId) {
      fetchAnalyticsData();
    }
  }, [playerId, timeframe]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      
      // Fetch player info
      const playerResponse = await fetch(`/api/players`);
      const playersData = await playerResponse.json();
      const playerInfo = playersData.players?.find((p: any) => p.id === playerId);
      setPlayer(playerInfo);

      // Fetch comprehensive career data
      const careerResponse = await fetch(`/api/player-career?playerId=${playerId}`);
      if (careerResponse.ok) {
        const careerData = await careerResponse.json();
        setAnalyticsData(careerData);
      }

    } catch (error) {
      console.error('Error fetching analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const exportAnalytics = () => {
    const exportData = {
      player,
      analytics: analyticsData,
      timeframe,
      exportDate: new Date().toISOString(),
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `${player?.name.replace(/\s+/g, '_')}_analytics.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(dataBlob);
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

  if (!player || !analyticsData) {
    return (
      <div className="container mx-auto p-6">
        <Card>
          <CardContent className="text-center py-12">
            <div className="text-red-500 mb-4">Analytics data not available</div>
            <Link href={`/players/${playerId}`}>
              <Button variant="outline">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Profile
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Process data for advanced charts
  const performanceData = analyticsData.performanceTrends?.slice(0, 20).reverse().map((match: any, index: number) => ({
    match: `M${index + 1}`,
    runs: match.runs,
    wickets: match.wickets,
    strikeRate: match.strikeRate,
    economyRate: match.economyRate,
    date: match.matchDate,
    tournament: match.tournament,
  })) || [];

  const consistencyData = performanceData.map((match: any, index: number) => ({
    match: index + 1,
    runsConsistency: Math.abs(match.runs - (analyticsData.careerStats?.totalRuns / analyticsData.careerStats?.totalMatches || 0)),
    wicketsConsistency: Math.abs(match.wickets - (analyticsData.careerStats?.totalWickets / analyticsData.careerStats?.totalMatches || 0)),
  }));

  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link href={`/players/${playerId}`}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Profile
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">{player.name} - Advanced Analytics</h1>
            <p className="text-muted-foreground">Deep dive into performance metrics and trends</p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <Select value={timeframe} onValueChange={setTimeframe}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="recent">Last 10 Matches</SelectItem>
              <SelectItem value="season">Current Season</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" size="sm" onClick={exportAnalytics}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-green-600">
                  {analyticsData.careerStats?.totalRuns || 0}
                </div>
                <div className="text-sm text-muted-foreground">Career Runs</div>
              </div>
              <TrendingUp className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-blue-600">
                  {analyticsData.careerStats?.totalWickets || 0}
                </div>
                <div className="text-sm text-muted-foreground">Career Wickets</div>
              </div>
              <TrendingUp className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-purple-600">
                  {analyticsData.careerStats?.battingAverage?.toFixed(1) || '0.0'}
                </div>
                <div className="text-sm text-muted-foreground">Strike Rate</div>
              </div>
              <TrendingUp className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-2xl font-bold text-orange-600">
                  {analyticsData.careerStats?.economyRate?.toFixed(2) || '0.00'}
                </div>
                <div className="text-sm text-muted-foreground">Economy Rate</div>
              </div>
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Advanced Analytics Tabs */}
      <Tabs defaultValue="performance" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="consistency">Consistency</TabsTrigger>
          <TabsTrigger value="matchups">Match-ups</TabsTrigger>
          <TabsTrigger value="predictions">Predictions</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
        </TabsList>

        <TabsContent value="performance" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Runs Trend</CardTitle>
                <CardDescription>Performance over recent matches</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="match" />
                    <YAxis />
                    <Tooltip />
                    <Line type="monotone" dataKey="runs" stroke="#22c55e" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Wickets Trend</CardTitle>
                <CardDescription>Bowling performance over time</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={performanceData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="match" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="wickets" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Performance Correlation</CardTitle>
              <CardDescription>Relationship between runs and strike rate</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <ScatterChart data={performanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="runs" name="Runs" />
                  <YAxis dataKey="strikeRate" name="Strike Rate" />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter name="Performance" dataKey="strikeRate" fill="#8884d8" />
                </ScatterChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="consistency" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Consistency Analysis</CardTitle>
              <CardDescription>How consistent is the player's performance?</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={consistencyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="match" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="runsConsistency" stroke="#f59e0b" strokeWidth={2} name="Runs Deviation" />
                  <Line type="monotone" dataKey="wicketsConsistency" stroke="#ef4444" strokeWidth={2} name="Wickets Deviation" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">
                  {performanceData.length > 0 ? 
                    (performanceData.reduce((sum: number, match: any) => sum + match.runs, 0) / performanceData.length).toFixed(1) : '0'}
                </div>
                <div className="text-sm text-muted-foreground">Average Runs</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">
                  {performanceData.length > 0 ? 
                    Math.sqrt(performanceData.reduce((sum: number, match: any) => {
                      const avg = performanceData.reduce((s: number, m: any) => s + m.runs, 0) / performanceData.length;
                      return sum + Math.pow(match.runs - avg, 2);
                    }, 0) / performanceData.length).toFixed(1) : '0'}
                </div>
                <div className="text-sm text-muted-foreground">Std Deviation</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">
                  {performanceData.length > 0 ? 
                    ((performanceData.filter((match: any) => match.runs > 0).length / performanceData.length) * 100).toFixed(0) : '0'}%
                </div>
                <div className="text-sm text-muted-foreground">Success Rate</div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="matchups" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Tournament Performance</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analyticsData.teamTimeline?.map((tournament: any, index: number) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded">
                      <div>
                        <div className="font-medium">{tournament.tournamentName}</div>
                        <div className="text-sm text-muted-foreground">{tournament.teamName}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold">{tournament.stats.runs} runs</div>
                        <div className="text-sm text-muted-foreground">{tournament.stats.wickets} wickets</div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Role Distribution</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Batting', value: analyticsData.careerStats?.totalRuns || 0 },
                        { name: 'Bowling', value: (analyticsData.careerStats?.totalWickets || 0) * 20 }, // Scale for visualization
                      ]}
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                      label
                    >
                      {[
                        { name: 'Batting', value: analyticsData.careerStats?.totalRuns || 0 },
                        { name: 'Bowling', value: (analyticsData.careerStats?.totalWickets || 0) * 20 },
                      ].map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="predictions" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Performance Predictions</CardTitle>
              <CardDescription>Based on current trends and historical data</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h3 className="font-semibold">Next Match Predictions</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Expected Runs:</span>
                      <span className="font-medium">
                        {performanceData.length > 0 ? 
                          Math.round(performanceData.slice(-5).reduce((sum: number, match: any) => sum + match.runs, 0) / 5) : 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Expected Wickets:</span>
                      <span className="font-medium">
                        {performanceData.length > 0 ? 
                          Math.round(performanceData.slice(-5).reduce((sum: number, match: any) => sum + match.wickets, 0) / 5) : 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Form Rating:</span>
                      <Badge variant={
                        performanceData.length > 0 && 
                        performanceData.slice(-3).reduce((sum: number, match: any) => sum + match.runs, 0) > 
                        performanceData.slice(-6, -3).reduce((sum: number, match: any) => sum + match.runs, 0) 
                        ? 'default' : 'secondary'
                      }>
                        {performanceData.length > 0 && 
                         performanceData.slice(-3).reduce((sum: number, match: any) => sum + match.runs, 0) > 
                         performanceData.slice(-6, -3).reduce((sum: number, match: any) => sum + match.runs, 0) 
                         ? 'Improving' : 'Stable'}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-semibold">Season Projections</h3>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Projected Season Runs:</span>
                      <span className="font-medium">
                        {analyticsData.careerStats?.totalMatches > 0 ? 
                          Math.round((analyticsData.careerStats.totalRuns / analyticsData.careerStats.totalMatches) * 20) : 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Projected Season Wickets:</span>
                      <span className="font-medium">
                        {analyticsData.careerStats?.totalMatches > 0 ? 
                          Math.round((analyticsData.careerStats.totalWickets / analyticsData.careerStats.totalMatches) * 20) : 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="comparison" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Player Comparison</CardTitle>
              <CardDescription>Compare with other players (Feature coming soon)</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <Filter className="h-12 w-12 mx-auto mb-4" />
                <p>Player comparison feature will be available soon.</p>
                <p className="text-sm">Compare batting averages, bowling figures, and career trajectories.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Embedded Career Analytics Component */}
      <Card>
        <CardHeader>
          <CardTitle>Comprehensive Career Analytics</CardTitle>
        </CardHeader>
        <CardContent>
          <PlayerCareerAnalytics playerId={playerId} playerName={player.name} />
        </CardContent>
      </Card>
    </div>
  );
}