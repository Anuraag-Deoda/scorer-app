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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Trophy,
  Users,
  BarChart,
  TrendingUp,
  Calendar,
  MapPin,
  Target,
  Loader2,
  Eye,
  GitCompare,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import TeamAnalyticsDashboard from "@/components/team-analytics-dashboard";
import TeamComparison from "@/components/team-comparison";

interface Team {
  id: number;
  name: string;
  logo?: string;
  homeGround?: string;
  foundedDate?: Date;
}

interface TeamSummary extends Team {
  totalTournaments: number;
  totalMatches: number;
  winPercentage: number;
  averageNetRunRate: number;
  tournamentsWon: number;
  lastTournament?: Date;
}

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeam, setSelectedTeam] = useState<TeamSummary | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  const { toast } = useToast();

  useEffect(() => {
    fetchTeams();
  }, []);

  const fetchTeams = async () => {
    try {
      setLoading(true);
      
      // First get all teams
      const teamsResponse = await fetch('/api/teams');
      if (!teamsResponse.ok) throw new Error('Failed to fetch teams');
      const teamsData = await teamsResponse.json();

      // Then get team histories for each team
      const teamSummaries = await Promise.all(
        teamsData.map(async (team: Team) => {
          try {
            const historyResponse = await fetch(`/api/teams/${team.id}/history`);
            if (historyResponse.ok) {
              const history = await historyResponse.json();
              return {
                ...team,
                totalTournaments: history.totalTournaments || 0,
                totalMatches: history.totalMatches || 0,
                winPercentage: history.winPercentage || 0,
                averageNetRunRate: history.averageNetRunRate || 0,
                tournamentsWon: history.tournamentsWon || 0,
                lastTournament: history.lastTournament,
              };
            } else {
              return {
                ...team,
                totalTournaments: 0,
                totalMatches: 0,
                winPercentage: 0,
                averageNetRunRate: 0,
                tournamentsWon: 0,
              };
            }
          } catch (error) {
            console.error(`Error fetching history for team ${team.id}:`, error);
            return {
              ...team,
              totalTournaments: 0,
              totalMatches: 0,
              winPercentage: 0,
              averageNetRunRate: 0,
              tournamentsWon: 0,
            };
          }
        })
      );

      setTeams(teamSummaries);
    } catch (error) {
      console.error('Error fetching teams:', error);
      toast({
        title: "Error",
        description: "Failed to fetch teams data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const initializeAllTeamHistories = async () => {
    try {
      setLoading(true);
      
      // Initialize history for all teams
      await Promise.all(
        teams.map(team => 
          fetch(`/api/teams/${team.id}/history`, { method: 'POST' })
        )
      );

      // Refresh data
      await fetchTeams();
      
      toast({
        title: "Success",
        description: "All team histories initialized successfully",
      });
    } catch (error) {
      console.error('Error initializing team histories:', error);
      toast({
        title: "Error",
        description: "Failed to initialize team histories",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getPerformanceBadge = (winPercentage: number) => {
    if (winPercentage >= 70) return { variant: "default" as const, label: "Excellent" };
    if (winPercentage >= 60) return { variant: "secondary" as const, label: "Good" };
    if (winPercentage >= 50) return { variant: "outline" as const, label: "Average" };
    return { variant: "destructive" as const, label: "Poor" };
  };

  if (loading && teams.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin" />
        <span className="ml-2">Loading teams...</span>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Team Management</h1>
          <p className="text-muted-foreground">
            Comprehensive team analytics and historical performance tracking
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={initializeAllTeamHistories} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
            Initialize All Histories
          </Button>
          <Button onClick={fetchTeams} variant="outline" disabled={loading}>
            Refresh Data
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Teams Overview</TabsTrigger>
          <TabsTrigger value="analytics">Team Analytics</TabsTrigger>
          <TabsTrigger value="comparison">Team Comparison</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Teams</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{teams.length}</div>
                <p className="text-xs text-muted-foreground">
                  Active teams in system
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Total Matches</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {teams.reduce((sum, team) => sum + team.totalMatches, 0)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Across all tournaments
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Championships</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {teams.reduce((sum, team) => sum + team.tournamentsWon, 0)}
                </div>
                <p className="text-xs text-muted-foreground">
                  Tournament winners
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Avg Win Rate</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {teams.length > 0 
                    ? (teams.reduce((sum, team) => sum + team.winPercentage, 0) / teams.length).toFixed(1)
                    : 0}%
                </div>
                <p className="text-xs text-muted-foreground">
                  Across all teams
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Teams Table */}
          <Card>
            <CardHeader>
              <CardTitle>All Teams</CardTitle>
              <CardDescription>
                Complete overview of team performance and statistics
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Team</TableHead>
                    <TableHead>Tournaments</TableHead>
                    <TableHead>Matches</TableHead>
                    <TableHead>Win Rate</TableHead>
                    <TableHead>Avg NRR</TableHead>
                    <TableHead>Championships</TableHead>
                    <TableHead>Performance</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {teams.map((team) => {
                    const performanceBadge = getPerformanceBadge(team.winPercentage);
                    return (
                      <TableRow key={team.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            {team.logo ? (
                              <img
                                src={team.logo}
                                alt={`${team.name} logo`}
                                className="w-6 h-6 rounded"
                              />
                            ) : (
                              <div className="w-6 h-6 bg-muted rounded-full flex items-center justify-center text-xs font-bold">
                                {team.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-semibold">{team.name}</div>
                              {team.homeGround && (
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                  <MapPin className="w-3 h-3" />
                                  {team.homeGround}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{team.totalTournaments}</TableCell>
                        <TableCell>{team.totalMatches}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{team.winPercentage.toFixed(1)}%</span>
                            {team.winPercentage > 50 ? (
                              <TrendingUp className="w-4 h-4 text-green-500" />
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className={team.averageNetRunRate >= 0 ? "text-green-600" : "text-red-600"}>
                            {team.averageNetRunRate > 0 ? '+' : ''}{team.averageNetRunRate.toFixed(2)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Trophy className="w-4 h-4 text-yellow-500" />
                            {team.tournamentsWon}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={performanceBadge.variant}>
                            {performanceBadge.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Dialog>
                            <DialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedTeam(team)}
                              >
                                <Eye className="w-4 h-4 mr-1" />
                                View Details
                              </Button>
                            </DialogTrigger>
                            <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                  {team.logo && (
                                    <img
                                      src={team.logo}
                                      alt={`${team.name} logo`}
                                      className="w-6 h-6 rounded"
                                    />
                                  )}
                                  {team.name} - Detailed Analytics
                                </DialogTitle>
                                <DialogDescription>
                                  Complete performance analysis and historical data
                                </DialogDescription>
                              </DialogHeader>
                              {selectedTeam && (
                                <TeamAnalyticsDashboard
                                  teamId={selectedTeam.id}
                                  teamName={selectedTeam.name}
                                />
                              )}
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          {selectedTeam ? (
            <TeamAnalyticsDashboard
              teamId={selectedTeam.id}
              teamName={selectedTeam.name}
            />
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <BarChart className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">Select a Team</h3>
                <p className="text-muted-foreground mb-4">
                  Choose a team from the overview tab to view detailed analytics
                </p>
                <Button onClick={() => setActiveTab('overview')}>
                  Go to Teams Overview
                </Button>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="comparison" className="space-y-4">
          <TeamComparison availableTeams={teams} />
        </TabsContent>
      </Tabs>
    </div>
  );
}