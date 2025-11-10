"use client";

import { useState, useEffect } from "react";
import type { Match, MatchSettings, Player, Tournament, Team } from "@/types";
import { createMatch, repairMatchState } from "@/lib/cricket-logic";
import NewMatchForm from "@/components/new-match-form";
import ScoringInterface from "@/components/scoring-interface";
import TournamentCreationForm from "@/components/tournament-creation-form";
import TournamentDashboard from "@/components/tournament-dashboard";
import TournamentsList from "@/components/tournaments-list";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CricketBallIcon } from "@/components/icons";
import { useToast } from "@/hooks/use-toast";
import PlayerRatingsDialog from "@/components/player-ratings-dialog";
import { ThemeSwitcher } from "@/components/ui/theme-switcher";
import { ThemePreview } from "@/components/ui/theme-preview";

// Utility to strip base64/logo fields from match data before localStorage
function stripBase64FieldsFromMatch(match: Match): Match {
  if (!match || !match.teams) return match;

  return {
    ...match,
    teams: match.teams.map((team) => {
      const { logo, ...rest } = team;
      // Only keep logo if it's a URL (not base64)
      return {
        ...rest,
        ...(logo && typeof logo === "string" && !logo.startsWith("data:")
          ? { logo }
          : {}),
      };
    }) as [Team, Team],
  };
}

// Utility to strip base64/logo fields from teams/players before sending to API
function stripBase64FieldsFromTournament(tournament: Tournament): Tournament {
  // Remove base64 from teams
  const cleanTeams = (tournament.teams || []).map((team: any) => {
    const { logo, ...rest } = team;
    // Only keep logo if it's a URL (not base64)
    return {
      ...rest,
      ...(logo && typeof logo === "string" && !logo.startsWith("data:")
        ? { logo }
        : {}),
    };
  });
  // Remove base64 from matches' teams if present
  const cleanMatches = (tournament.matches || []).map((match: any) => {
    // If match.matchData exists, clean its teams as well
    let cleanMatchData = match.matchData;
    if (match.matchData && Array.isArray(match.matchData.teams)) {
      cleanMatchData = {
        ...match.matchData,
        teams: match.matchData.teams.map((team: any) => {
          const { logo, ...rest } = team;
          return {
            ...rest,
            ...(logo && typeof logo === "string" && !logo.startsWith("data:")
              ? { logo }
              : {}),
          };
        }),
      };
    }
    return { ...match, matchData: cleanMatchData };
  });
  return {
    ...tournament,
    teams: cleanTeams,
    matches: cleanMatches,
  };
}
const LOCAL_STORAGE_KEY = "cricket-clash-scorer-match";

//console.log = () => {}
export default function Home() {
  const [match, setMatch] = useState<Match | null>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [currentTournament, setCurrentTournament] = useState<Tournament | null>(
    null
  );
  const [activeTab, setActiveTab] = useState("matches");
  const [isClient, setIsClient] = useState(false);
  const [isRatingsOpen, setIsRatingsOpen] = useState(false);
  const [players, setPlayers] = useState<Player[]>([]);
  const [isLoadingTournaments, setIsLoadingTournaments] = useState(false);
  const { toast } = useToast();

  // console.log = () => {}
  useEffect(() => {
    setIsClient(true);
    // Fetch players from the API on load
    fetch("/api/players")
      .then((res) => res.json())
      .then((data) => {
        setPlayers(data.players || []);
      })
      .catch(() => {
        setPlayers([]);
      });

    try {
      const savedMatch = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedMatch) {
        const parsedMatch = JSON.parse(savedMatch);
        // Repair any inconsistent match state
        const repairedMatch = repairMatchState(parsedMatch);
        setMatch(repairedMatch);
      }
    } catch (error) {
      console.error("Failed to load data from local storage", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load saved data.",
      });
    }

    // Fetch tournaments from database
    fetchTournaments();
  }, [toast]);

  useEffect(() => {
    if (match) {
      try {
        // Strip base64 logo data before saving to localStorage
        const cleanMatch = stripBase64FieldsFromMatch(match);
        // localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(cleanMatch));
      } catch (error) {
        console.error("Failed to save match to local storage", error);
        toast({
          variant: "destructive",
          title: "Error",
          description: "Could not save match progress.",
        });
      }
    }
  }, [match, toast]);

  const fetchTournaments = async () => {
    setIsLoadingTournaments(true);
    try {
      const response = await fetch("/api/tournaments");
      if (response.ok) {
        const data = await response.json();
        setTournaments(data.tournaments || []);
      } else {
        console.error("Failed to fetch tournaments");
        toast({
          variant: "destructive",
          title: "Error",
          description: "Could not load tournaments from database.",
        });
      }
    } catch (error) {
      console.error("Error fetching tournaments:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Could not load tournaments from database.",
      });
    } finally {
      setIsLoadingTournaments(false);
    }
  };

  const handleNewMatch = (settings: MatchSettings) => {
    const team1Players = players.slice(0, 11);
    const team2Players = players.slice(11, 22);

    const team1: Team = {
      id: 1,
      name: settings.teamNames[0],
      players: team1Players,
      impactPlayerUsed: false,
    };
    const team2: Team = {
      id: 2,
      name: settings.teamNames[1],
      players: team2Players,
      impactPlayerUsed: false,
    };

    const newMatch = createMatch([team1, team2], settings);
    setMatch(newMatch);
    setActiveTab("matches");
  };

  const handleEndMatch = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
    setMatch(null);
    toast({
      title: "Match Ended",
      description: "The match data has been cleared.",
    });
  };

  const handleCreateTournament = (tournament: Tournament) => {
    setTournaments([...tournaments, tournament]);
    setCurrentTournament(tournament);
    setActiveTab("tournaments");
    toast({
      title: "Tournament Created",
      description: `${tournament.name} has been created successfully!`,
    });
  };

  const handleTournamentUpdate = async (updatedTournament: Tournament) => {
    try {
      // Strip base64/logo fields before sending
      const cleanTournament =
        stripBase64FieldsFromTournament(updatedTournament);
      // Update tournament in database
      const response = await fetch(`/api/tournaments/${updatedTournament.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          matches: cleanTournament.matches,
          teams: cleanTournament.teams,
          status: cleanTournament.status,
          awards: cleanTournament.awards,
        }),
      });

      if (!response.ok) {
        // throw new Error('Failed to update tournament');
      }

      // Update local state
      setTournaments(
        tournaments.map((t) =>
          t.id === updatedTournament.id ? updatedTournament : t
        )
      );
      setCurrentTournament(updatedTournament);

      // toast({
      //   title: "Success",
      //   description: "Tournament updated successfully!",
      // });
    } catch (error) {
      console.error("Error updating tournament:", error);
      // toast({
      //   variant: "destructive",
      //   title: "Error",
      //   description: "Failed to update tournament. Please try again.",
      // });
    }
  };

  const handleBackToTournaments = () => {
    setCurrentTournament(null);
  };

  const handleDeleteTournament = async (tournamentId: string) => {
    try {
      const response = await fetch(`/api/tournaments/${tournamentId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete tournament");
      }

      // Remove tournament from tournaments list
      const updatedTournaments = tournaments.filter(
        (t) => t.id !== tournamentId
      );
      setTournaments(updatedTournaments);

      // If the deleted tournament was the current one, go back to tournaments list
      if (currentTournament?.id === tournamentId) {
        setCurrentTournament(null);
      }

      toast({
        title: "Tournament Deleted",
        description: "Tournament and all associated data has been removed.",
      });
    } catch (error) {
      console.error("Error deleting tournament:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete tournament. Please try again.",
      });
    }
  };

  if (!isClient) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <CricketBallIcon className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  if (currentTournament) {
    return (
      <main className="container mx-auto p-2 sm:p-4">
        <TournamentDashboard
          tournament={currentTournament}
          onTournamentUpdate={handleTournamentUpdate}
          onBackToTournaments={handleBackToTournaments}
        />
      </main>
    );
  }

  return (
    <main className="container mx-auto p-2 sm:p-4">
      <header className="relative my-4 md:my-6 bg-gradient-theme rounded-2xl p-6 border-gradient">
        <div className="absolute top-4 right-4">
          <ThemeSwitcher />
        </div>
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-3 mb-2">
            <CricketBallIcon className="w-8 h-8 sm:w-10 sm:h-10 animate-float text-primary" />
            <h1 className="font-headline text-3xl sm:text-4xl md:text-5xl font-bold text-gradient-rainbow">
              Cricket Clash Scorer
            </h1>
            <CricketBallIcon
              className="w-8 h-8 sm:w-10 sm:h-10 animate-float text-primary"
              style={{ animationDelay: "1s" }}
            />
          </div>
        </div>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4 max-w-3xl mx-auto mb-6 bg-gradient-card border-gradient p-1 rounded-xl">
          <TabsTrigger
            value="matches"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all-smooth hover-lift text-xs sm:text-sm"
          >
            🏏 Matches
          </TabsTrigger>
          <TabsTrigger
            value="tournaments"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all-smooth hover-lift text-xs sm:text-sm"
          >
            🏆 Tournaments
          </TabsTrigger>
          <TabsTrigger
            value="players"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all-smooth hover-lift text-xs sm:text-sm"
          >
            👤 Players
          </TabsTrigger>
          <TabsTrigger
            value="teams"
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground transition-all-smooth hover-lift text-xs sm:text-sm"
          >
            👥 Teams
          </TabsTrigger>
        </TabsList>

        <TabsContent value="matches" className="space-y-4">
          {match ? (
            <ScoringInterface
              match={match}
              setMatch={setMatch}
              endMatch={handleEndMatch}
              playerStats={[]}
              tournament={null}
            />
          ) : (
            <>
              <Card className="max-w-2xl mx-auto shadow-lg bg-gradient-card border-gradient hover-lift card-glow-hover">
                <CardContent className="p-4 sm:p-6">
                  <NewMatchForm onNewMatch={handleNewMatch} />
                </CardContent>
              </Card>
              <div className="text-center mt-4">
                <Button
                  variant="outline"
                  onClick={() => setIsRatingsOpen(true)}
                >
                  View Player Ratings
                </Button>
              </div>
            </>
          )}
        </TabsContent>

        <TabsContent value="tournaments" className="space-y-4">
          <TournamentsList
            tournaments={tournaments}
            onCreateTournament={() => setActiveTab("create-tournament")}
            onViewTournament={setCurrentTournament}
            onDeleteTournament={handleDeleteTournament}
            isLoading={isLoadingTournaments}
            onRefresh={fetchTournaments}
          />
        </TabsContent>

        <TabsContent value="players" className="space-y-4">
          <div className="max-w-4xl mx-auto">
            <Card className="bg-gradient-card border-gradient hover-lift card-glow-hover">
              <CardContent className="p-6">
                <div className="text-center space-y-4">
                  <h2 className="text-2xl font-bold text-gradient">
                    Player Management
                  </h2>
                  <p className="text-muted-foreground">
                    Access comprehensive player profiles, career analytics, and
                    performance tracking
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button
                      onClick={() => window.open("/players", "_blank")}
                      className="flex items-center space-x-2"
                    >
                      <span>View All Players</span>
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setIsRatingsOpen(true)}
                      className="flex items-center space-x-2"
                    >
                      <span>Manage Player Ratings</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-2 pulse-primary">
                        {players.length}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Total Players
                      </div>
                    </div>
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-1 pulse-primary">
                        {
                          players.filter((p) => p.rating && p.rating > 80)
                            .length
                        }
                      </div>
                      <div className="text-sm text-muted-foreground">
                        High Rated (80+)
                      </div>
                    </div>
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-5 pulse-primary">
                        {Math.round(
                          players.reduce((sum, p) => sum + (p.rating || 0), 0) /
                            players.length
                        ) || 0}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Average Rating
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="teams" className="space-y-4">
          <div className="max-w-4xl mx-auto">
            <Card className="bg-gradient-card border-gradient hover-lift card-glow-hover">
              <CardContent className="p-6">
                <div className="text-center space-y-4">
                  <h2 className="text-2xl font-bold text-gradient">
                    Team Analytics & Management
                  </h2>
                  <p className="text-muted-foreground">
                    Comprehensive team performance tracking, historical
                    analysis, and cross-tournament comparisons
                  </p>
                  <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Button
                      onClick={() => window.open("/teams", "_blank")}
                      className="flex items-center space-x-2"
                    >
                      <span>View Team Analytics</span>
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-2 pulse-primary">
                        11
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Active Teams
                      </div>
                    </div>
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-1 pulse-primary">
                        Cross-Tournament
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Performance Tracking
                      </div>
                    </div>
                    <div className="text-center p-4 border-gradient rounded-lg bg-gradient-theme hover-lift transition-all-smooth">
                      <div className="text-2xl font-bold text-chart-5 pulse-primary">
                        Head-to-Head
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Records & Analytics
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 p-4 bg-gradient-theme rounded-lg border-gradient">
                    <h3 className="font-semibold mb-2 text-gradient">
                      Features Available:
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm text-left">
                      <div>• Historical performance across all tournaments</div>
                      <div>• Head-to-head records between teams</div>
                      <div>• Venue-specific performance analysis</div>
                      <div>• Team composition evolution tracking</div>
                      <div>• Win percentage and trend analysis</div>
                      <div>• Multi-team comparison tools</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="themes" className="space-y-4">
          <div className="max-w-6xl mx-auto">
            <ThemePreview />
          </div>
        </TabsContent>

        <TabsContent value="create-tournament" className="space-y-4">
          <div className="max-w-4xl mx-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Create New Tournament</h2>
              <Button
                variant="outline"
                onClick={() => setActiveTab("tournaments")}
              >
                ← Back to Tournaments
              </Button>
            </div>
            <TournamentCreationForm
              onTournamentCreated={handleCreateTournament}
              onCancel={() => setActiveTab("tournaments")}
            />
          </div>
        </TabsContent>
      </Tabs>

      <footer className="text-center mt-8 sm:mt-12 p-6 bg-gradient-theme rounded-xl border-gradient">
        <div className="space-y-2">
          <p className="text-sm text-gradient font-medium">
            &copy; {new Date().getFullYear()} Cricket Clash Scorer. All rights
            reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Powered by AI • Built with ❤️ for Cricket Enthusiasts
          </p>
        </div>
      </footer>

      <PlayerRatingsDialog
        isOpen={isRatingsOpen}
        onOpenChange={setIsRatingsOpen}
        players={players}
      />
    </main>
  );
}
