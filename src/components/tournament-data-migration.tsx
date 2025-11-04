"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Database, Download, AlertTriangle, CheckCircle, RefreshCw, Trophy } from 'lucide-react';

interface TournamentAnalysis {
  summary: {
    totalTournaments: number;
    totalPlayers: number;
    existingPlayerStats: number;
    existingCareerHistory: number;
  };
  tournaments: Array<{
    id: string;
    name: string;
    status: string;
    totalMatches: number;
    matchesWithData: number;
    teams: Array<{
      name: string;
      playerCount: number;
    }>;
  }>;
  canMigrate: boolean;
  message: string;
}

interface MigrationResult {
  success: boolean;
  message: string;
  results: {
    totalStatsCreated: number;
    totalHistoryCreated: number;
    processedTournaments: Array<{
      id: string;
      name: string;
      matchesProcessed: number;
    }>;
  };
  finalCounts: {
    playerStats: number;
    careerHistory: number;
  };
}

export function TournamentDataMigration() {
  const [isOpen, setIsOpen] = useState(false);
  const [analysis, setAnalysis] = useState<TournamentAnalysis | null>(null);
  const [migrationResult, setMigrationResult] = useState<MigrationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analyzeData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/migrate-tournament-data?action=analyze');
      if (!response.ok) throw new Error('Failed to analyze tournament data');
      
      const data = await response.json();
      setAnalysis(data);
      setMigrationResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const migrateData = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/migrate-tournament-data?action=migrate');
      if (!response.ok) throw new Error('Failed to migrate tournament data');
      
      const data = await response.json();
      setMigrationResult(data);
      
      // Refresh analysis
      await analyzeData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && !analysis) {
      analyzeData();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center space-x-2">
          <Database className="h-4 w-4" />
          <span>Migrate Tournament Data</span>
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Database className="h-5 w-5" />
            <span>Tournament Data Migration</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Error Display */}
          {error && (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Loading State */}
          {loading && (
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center space-x-4">
                  <RefreshCw className="h-6 w-6 animate-spin" />
                  <div>
                    <div className="font-medium">Processing...</div>
                    <div className="text-sm text-muted-foreground">
                      {migrationResult ? 'Migrating tournament data...' : 'Analyzing tournament data...'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Migration Result */}
          {migrationResult && (
            <Alert className={migrationResult.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="font-medium">{migrationResult.message}</div>
                {migrationResult.success && (
                  <div className="mt-2 text-sm">
                    <div>✅ Created {migrationResult.results.totalStatsCreated} player stats records</div>
                    <div>✅ Created {migrationResult.results.totalHistoryCreated} career history records</div>
                    <div>📊 Final counts: {migrationResult.finalCounts.playerStats} stats, {migrationResult.finalCounts.careerHistory} career records</div>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          {/* Analysis Results */}
          {analysis && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Trophy className="h-5 w-5" />
                    <span>Tournament Analysis</span>
                  </CardTitle>
                  <CardDescription>{analysis.message}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold">{analysis.summary.totalTournaments}</div>
                      <div className="text-sm text-muted-foreground">Tournaments</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold">{analysis.summary.totalPlayers}</div>
                      <div className="text-sm text-muted-foreground">Total Players</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-blue-600">{analysis.summary.existingPlayerStats}</div>
                      <div className="text-sm text-muted-foreground">Existing Stats</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">{analysis.summary.existingCareerHistory}</div>
                      <div className="text-sm text-muted-foreground">Career Records</div>
                    </div>
                  </div>

                  {analysis.tournaments.length > 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">Tournament Details</h3>
                        <Badge variant="secondary">
                          {analysis.tournaments.length} tournaments
                        </Badge>
                      </div>
                      
                      <div className="space-y-3 max-h-60 overflow-y-auto">
                        {analysis.tournaments.map((tournament, index) => (
                          <div key={tournament.id} className="border rounded-lg p-4">
                            <div className="flex items-center justify-between mb-2">
                              <div className="font-medium">{tournament.name}</div>
                              <Badge variant={tournament.status === 'completed' ? 'default' : 'secondary'}>
                                {tournament.status}
                              </Badge>
                            </div>
                            
                            <div className="grid grid-cols-2 gap-4 text-sm text-muted-foreground">
                              <div>
                                <div>Total Matches: {tournament.totalMatches}</div>
                                <div>Matches with Data: {tournament.matchesWithData}</div>
                              </div>
                              <div>
                                <div>Teams: {tournament.teams.length}</div>
                                <div>Total Players: {tournament.teams.reduce((sum, team) => sum + team.playerCount, 0)}</div>
                              </div>
                            </div>
                            
                            {tournament.teams.length > 0 && (
                              <div className="mt-2">
                                <div className="text-xs text-muted-foreground mb-1">Teams:</div>
                                <div className="flex flex-wrap gap-1">
                                  {tournament.teams.map((team, teamIndex) => (
                                    <Badge key={teamIndex} variant="outline" className="text-xs">
                                      {team.name} ({team.playerCount})
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-between">
                <Button variant="outline" onClick={analyzeData} disabled={loading}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh Analysis
                </Button>
                
                {analysis.canMigrate && analysis.tournaments.length > 0 && (
                  <Button 
                    onClick={migrateData} 
                    disabled={loading}
                    className="flex items-center space-x-2"
                  >
                    <Download className="h-4 w-4" />
                    <span>Migrate Tournament Data</span>
                  </Button>
                )}
                
                {!analysis.canMigrate && analysis.summary.existingPlayerStats > 0 && (
                  <div className="text-sm text-muted-foreground">
                    ⚠️ Player stats already exist. Migration may create duplicates.
                  </div>
                )}
              </div>
            </>
          )}

          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle>Migration Process</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div>• <strong>Analyzes:</strong> Existing tournaments and match data in the database</div>
              <div>• <strong>Extracts:</strong> Player performance data from completed tournament matches</div>
              <div>• <strong>Creates:</strong> PlayerStats records for individual match performances</div>
              <div>• <strong>Builds:</strong> PlayerCareerHistory records for tournament-level aggregations</div>
              <div>• <strong>Calculates:</strong> Batting and bowling averages, strike rates, economy rates</div>
              <div>• <strong>Safe:</strong> Only processes tournaments with actual match data</div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}