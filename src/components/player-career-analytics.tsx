"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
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
  PieChart, 
  Pie, 
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar
} from 'recharts';
import { TrendingUp, BarChart3, PieChart as PieChartIcon, Activity } from 'lucide-react';

interface PlayerAnalyticsProps {
  playerId: number;
  playerName: string;
}

interface AnalyticsData {
  performanceTrends: Array<{
    matchDate: string;
    runs: number;
    wickets: number;
    strikeRate: number;
    economyRate: number;
    tournament: string;
    opponent: string;
  }>;
  tournamentBreakdown: Array<{
    tournament: string;
    matches: number;
    runs: number;
    wickets: number;
    average: number;
    strikeRate: number;
    economyRate: number;
  }>;
  phaseAnalysis: {
    powerplay: { runs: number; balls: number; strikeRate: number };
    middle: { runs: number; balls: number; strikeRate: number };
    death: { runs: number; balls: number; strikeRate: number };
  };
  oppositionAnalysis: Array<{
    opponent: string;
    matches: number;
    runs: number;
    wickets: number;
    average: number;
    dominanceScore: number;
  }>;
  milestones: Array<{
    milestone: string;
    achieved: boolean;
    progress: number;
    target: number;
  }>;
  strengthsWeaknesses: {
    batting: Array<{ aspect: string; score: number; category: 'strength' | 'weakness' }>;
    bowling: Array<{ aspect: string; score: number; category: 'strength' | 'weakness' }>;
  };
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8'];

export function PlayerCareerAnalytics({ playerId, playerName }: PlayerAnalyticsProps) {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTimeframe, setSelectedTimeframe] = useState('all');
  const [selectedMetric, setSelectedMetric] = useState('runs');

  useEffect(() => {
    fetchAnalyticsData();
  }, [playerId, selectedTimeframe]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      
      // Fetch player career data
      const response = await fetch(`/api/player-career?playerId=${playerId}`);
      if (!response.ok) throw new Error('Failed to fetch data');
      
      const careerData = await response.json();
      
      // Process data for analytics
      const processedData = processAnalyticsData(careerData);
      setAnalyticsData(processedData);
      
    } catch (error) {
      console.error('Error fetching analytics data:', error);
    } finally {
      setLoading(false);
    }
  };

  const processAnalyticsData = (careerData: any): AnalyticsData => {
    const { performanceTrends, teamTimeline, recentMatches } = careerData;

    // Performance trends over time
    const trends = performanceTrends.slice(0, 20).reverse().map((match: any, index: number) => ({
      matchDate: new Date(match.matchDate).toLocaleDateString(),
      runs: match.runs,
      wickets: match.wickets,
      strikeRate: match.strikeRate,
      economyRate: match.economyRate,
      tournament: match.tournament,
      opponent: match.team, // This would be opponent in actual implementation
    }));

    // Tournament breakdown
    const tournamentStats = teamTimeline.reduce((acc: any, entry: any) => {
      const tournament = entry.tournamentName;
      if (!acc[tournament]) {
        acc[tournament] = {
          tournament,
          matches: 0,
          runs: 0,
          wickets: 0,
          ballsFaced: 0,
          ballsBowled: 0,
        };
      }
      acc[tournament].matches += entry.stats.matches;
      acc[tournament].runs += entry.stats.runs;
      acc[tournament].wickets += entry.stats.wickets;
      return acc;
    }, {});

    const tournamentBreakdown = Object.values(tournamentStats).map((stats: any) => ({
      ...stats,
      average: stats.matches > 0 ? stats.runs / stats.matches : 0,
      strikeRate: stats.ballsFaced > 0 ? (stats.runs / stats.ballsFaced) * 100 : 0,
      economyRate: stats.ballsBowled > 0 ? (stats.runsConceded / stats.ballsBowled) * 6 : 0,
    }));

    // Phase analysis (simplified - would need more detailed match data)
    const phaseAnalysis = {
      powerplay: { runs: 120, balls: 80, strikeRate: 150 },
      middle: { runs: 200, balls: 150, strikeRate: 133 },
      death: { runs: 80, balls: 40, strikeRate: 200 },
    };

    // Opposition analysis (simplified)
    const oppositionAnalysis = [
      { opponent: 'Team A', matches: 5, runs: 150, wickets: 8, average: 30, dominanceScore: 75 },
      { opponent: 'Team B', matches: 4, runs: 120, wickets: 6, average: 30, dominanceScore: 65 },
      { opponent: 'Team C', matches: 6, runs: 180, wickets: 10, average: 30, dominanceScore: 80 },
    ];

    // Career milestones
    const totalRuns = careerData.careerStats.totalRuns;
    const totalWickets = careerData.careerStats.totalWickets;
    
    const milestones = [
      { milestone: '500 Runs', achieved: totalRuns >= 500, progress: Math.min(totalRuns, 500), target: 500 },
      { milestone: '1000 Runs', achieved: totalRuns >= 1000, progress: Math.min(totalRuns, 1000), target: 1000 },
      { milestone: '50 Wickets', achieved: totalWickets >= 50, progress: Math.min(totalWickets, 50), target: 50 },
      { milestone: '100 Wickets', achieved: totalWickets >= 100, progress: Math.min(totalWickets, 100), target: 100 },
    ];

    // Strengths and weaknesses analysis
    const battingAvg = careerData.careerStats.battingAverage;
    const economyRate = careerData.careerStats.economyRate;
    
    const strengthsWeaknesses = {
      batting: [
        { aspect: 'Strike Rate', score: battingAvg, category: battingAvg > 120 ? 'strength' : 'weakness' as const },
        { aspect: 'Consistency', score: 75, category: 'strength' as const },
        { aspect: 'Power Hitting', score: 85, category: 'strength' as const },
        { aspect: 'Rotation', score: 60, category: 'weakness' as const },
      ],
      bowling: [
        { aspect: 'Economy Rate', score: economyRate < 7 ? 90 : 60, category: economyRate < 7 ? 'strength' : 'weakness' as const },
        { aspect: 'Wicket Taking', score: 70, category: 'strength' as const },
        { aspect: 'Death Bowling', score: 55, category: 'weakness' as const },
        { aspect: 'Variations', score: 80, category: 'strength' as const },
      ],
    };

    return {
      performanceTrends: trends,
      tournamentBreakdown,
      phaseAnalysis,
      oppositionAnalysis,
      milestones,
      strengthsWeaknesses,
    };
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!analyticsData) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center text-muted-foreground">
            No analytics data available
          </div>
        </CardContent>
      </Card>
    );
  }

  const radarData = [
    { subject: 'Strike Rate', A: analyticsData.strengthsWeaknesses.batting[0]?.score || 0, fullMark: 100 },
    { subject: 'Consistency', A: analyticsData.strengthsWeaknesses.batting[1]?.score || 0, fullMark: 100 },
    { subject: 'Power', A: analyticsData.strengthsWeaknesses.batting[2]?.score || 0, fullMark: 100 },
    { subject: 'Economy', A: analyticsData.strengthsWeaknesses.bowling[0]?.score || 0, fullMark: 100 },
    { subject: 'Wickets', A: analyticsData.strengthsWeaknesses.bowling[1]?.score || 0, fullMark: 100 },
    { subject: 'Variations', A: analyticsData.strengthsWeaknesses.bowling[3]?.score || 0, fullMark: 100 },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Activity className="h-5 w-5" />
            <span>Career Analytics - {playerName}</span>
          </CardTitle>
          <CardDescription>
            Advanced performance analysis and insights
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex space-x-4 mb-4">
            <Select value={selectedTimeframe} onValueChange={setSelectedTimeframe}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="recent">Last 10 Matches</SelectItem>
                <SelectItem value="season">Current Season</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={selectedMetric} onValueChange={setSelectedMetric}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="runs">Runs</SelectItem>
                <SelectItem value="wickets">Wickets</SelectItem>
                <SelectItem value="strikeRate">Strike Rate</SelectItem>
                <SelectItem value="economyRate">Economy Rate</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="trends" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="trends">Performance Trends</TabsTrigger>
          <TabsTrigger value="tournaments">Tournament Analysis</TabsTrigger>
          <TabsTrigger value="phases">Phase Analysis</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
          <TabsTrigger value="radar">Skills Radar</TabsTrigger>
        </TabsList>

        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Performance Over Time</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={analyticsData.performanceTrends}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="matchDate" />
                  <YAxis />
                  <Tooltip />
                  <Line 
                    type="monotone" 
                    dataKey={selectedMetric} 
                    stroke="#8884d8" 
                    strokeWidth={2}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Form Analysis</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {analyticsData.performanceTrends.slice(-5).reduce((sum, match) => sum + match.runs, 0)}
                  </div>
                  <div className="text-sm text-muted-foreground">Last 5 Matches Runs</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {analyticsData.performanceTrends.slice(-5).reduce((sum, match) => sum + match.wickets, 0)}
                  </div>
                  <div className="text-sm text-muted-foreground">Last 5 Matches Wickets</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {(analyticsData.performanceTrends.slice(-5).reduce((sum, match) => sum + match.strikeRate, 0) / 5).toFixed(1)}
                  </div>
                  <div className="text-sm text-muted-foreground">Avg Strike Rate</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-orange-600">
                    {(analyticsData.performanceTrends.slice(-5).reduce((sum, match) => sum + match.economyRate, 0) / 5).toFixed(1)}
                  </div>
                  <div className="text-sm text-muted-foreground">Avg Economy</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tournaments" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart3 className="h-5 w-5" />
                <span>Tournament Performance</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={analyticsData.tournamentBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="tournament" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="runs" fill="#8884d8" />
                  <Bar dataKey="wickets" fill="#82ca9d" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {analyticsData.tournamentBreakdown.map((tournament, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-lg">{tournament.tournament}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span>Matches:</span>
                      <span className="font-medium">{tournament.matches}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Runs:</span>
                      <span className="font-medium">{tournament.runs}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Wickets:</span>
                      <span className="font-medium">{tournament.wickets}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Average:</span>
                      <span className="font-medium">{tournament.average.toFixed(1)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="phases" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <PieChartIcon className="h-5 w-5" />
                <span>Match Phase Analysis</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Powerplay (1-6 overs)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Runs:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.powerplay.runs}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Balls:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.powerplay.balls}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Strike Rate:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.powerplay.strikeRate}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Middle Overs (7-15)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Runs:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.middle.runs}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Balls:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.middle.balls}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Strike Rate:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.middle.strikeRate}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Death Overs (16-20)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span>Runs:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.death.runs}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Balls:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.death.balls}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Strike Rate:</span>
                        <span className="font-medium">{analyticsData.phaseAnalysis.death.strikeRate}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="milestones" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Career Milestones</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {analyticsData.milestones.map((milestone, index) => (
                  <div key={index} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{milestone.milestone}</span>
                      <Badge variant={milestone.achieved ? 'default' : 'secondary'}>
                        {milestone.achieved ? 'Achieved' : 'In Progress'}
                      </Badge>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full" 
                        style={{ width: `${(milestone.progress / milestone.target) * 100}%` }}
                      ></div>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {milestone.progress} / {milestone.target}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="radar" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Skills Assessment</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <RadarChart data={radarData}>
                  <PolarGrid />
                  <PolarAngleAxis dataKey="subject" />
                  <PolarRadiusAxis angle={90} domain={[0, 100]} />
                  <Radar
                    name="Player"
                    dataKey="A"
                    stroke="#8884d8"
                    fill="#8884d8"
                    fillOpacity={0.6}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Batting Strengths & Weaknesses</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.strengthsWeaknesses.batting.map((item, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <span>{item.aspect}</span>
                      <div className="flex items-center space-x-2">
                        <Badge variant={item.category === 'strength' ? 'default' : 'destructive'}>
                          {item.score}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {item.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Bowling Strengths & Weaknesses</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {analyticsData.strengthsWeaknesses.bowling.map((item, index) => (
                    <div key={index} className="flex items-center justify-between">
                      <span>{item.aspect}</span>
                      <div className="flex items-center space-x-2">
                        <Badge variant={item.category === 'strength' ? 'default' : 'destructive'}>
                          {item.score}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {item.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}