"use client";

import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Trash2, Search, AlertTriangle, CheckCircle, RefreshCw } from 'lucide-react';

interface DuplicateInfo {
  totalPlayers: number;
  duplicateNamesCount: number;
  totalDuplicates: number;
  expectedFinalCount: number;
  topDuplicates: Array<{
    name: string;
    count: number;
    players: Array<{ id: number; createdAt: string; rating?: number }>;
  }>;
  summary: string;
}

interface CleanupResult {
  success: boolean;
  message: string;
  beforeCount: number;
  afterCount: number;
  totalDeleted: number;
  processedNames: Array<{
    name: string;
    kept: number;
    deleted: number[];
    deletedCount: number;
  }>;
  remainingDuplicates: number;
  allDuplicatesRemoved: boolean;
}

export function PlayerCleanupDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateInfo | null>(null);
  const [cleanupResult, setCleanupResult] = useState<CleanupResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkDuplicates = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/cleanup-players?action=check');
      if (!response.ok) throw new Error('Failed to check duplicates');
      
      const data = await response.json();
      setDuplicateInfo(data);
      setCleanupResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const cleanupDuplicates = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/cleanup-players?action=clean');
      if (!response.ok) throw new Error('Failed to cleanup duplicates');
      
      const data = await response.json();
      setCleanupResult(data);
      
      // Refresh the duplicate info
      await checkDuplicates();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open && !duplicateInfo) {
      checkDuplicates();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="flex items-center space-x-2">
          <Trash2 className="h-4 w-4" />
          <span>Cleanup Duplicates</span>
        </Button>
      </DialogTrigger>
      
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Trash2 className="h-5 w-5" />
            <span>Player Duplicate Cleanup</span>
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
                      {duplicateInfo ? 'Cleaning up duplicates...' : 'Checking for duplicates...'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Cleanup Result */}
          {cleanupResult && (
            <Alert className={cleanupResult.success ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'}>
              <CheckCircle className="h-4 w-4" />
              <AlertDescription>
                <div className="font-medium">{cleanupResult.message}</div>
                <div className="mt-2 text-sm">
                  <div>Players before: {cleanupResult.beforeCount}</div>
                  <div>Players after: {cleanupResult.afterCount}</div>
                  <div>Deleted: {cleanupResult.totalDeleted}</div>
                  {cleanupResult.allDuplicatesRemoved ? (
                    <div className="text-green-600 font-medium">✅ All duplicates removed!</div>
                  ) : (
                    <div className="text-orange-600">⚠️ {cleanupResult.remainingDuplicates} names still have duplicates</div>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {/* Duplicate Info */}
          {duplicateInfo && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Search className="h-5 w-5" />
                    <span>Duplicate Analysis</span>
                  </CardTitle>
                  <CardDescription>{duplicateInfo.summary}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                    <div className="text-center">
                      <div className="text-2xl font-bold">{duplicateInfo.totalPlayers}</div>
                      <div className="text-sm text-muted-foreground">Total Players</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-orange-600">{duplicateInfo.duplicateNamesCount}</div>
                      <div className="text-sm text-muted-foreground">Names with Duplicates</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-red-600">{duplicateInfo.totalDuplicates}</div>
                      <div className="text-sm text-muted-foreground">Can be Deleted</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-green-600">{duplicateInfo.expectedFinalCount}</div>
                      <div className="text-sm text-muted-foreground">Final Count</div>
                    </div>
                  </div>

                  {duplicateInfo.totalDuplicates > 0 && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold">Top Duplicates</h3>
                        <Badge variant="secondary">
                          Showing {Math.min(duplicateInfo.topDuplicates.length, 10)} of {duplicateInfo.duplicateNamesCount}
                        </Badge>
                      </div>
                      
                      <div className="space-y-2 max-h-60 overflow-y-auto">
                        {duplicateInfo.topDuplicates.map((duplicate, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border rounded">
                            <div>
                              <div className="font-medium">{duplicate.name}</div>
                              <div className="text-sm text-muted-foreground">
                                {duplicate.count} copies (IDs: {duplicate.players.map(p => p.id).join(', ')})
                              </div>
                            </div>
                            <Badge variant="destructive">
                              -{duplicate.count - 1}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-between">
                <Button variant="outline" onClick={checkDuplicates} disabled={loading}>
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh Check
                </Button>
                
                {duplicateInfo.totalDuplicates > 0 && (
                  <Button 
                    variant="destructive" 
                    onClick={cleanupDuplicates} 
                    disabled={loading}
                    className="flex items-center space-x-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete {duplicateInfo.totalDuplicates} Duplicates</span>
                  </Button>
                )}
              </div>
            </>
          )}

          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle>How it Works</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div>• <strong>Safe Operation:</strong> Keeps the oldest player record (lowest ID) for each name</div>
              <div>• <strong>Data Preservation:</strong> Merges all statistics, achievements, and career history</div>
              <div>• <strong>Reference Updates:</strong> Updates all match records to point to the kept player</div>
              <div>• <strong>No Data Loss:</strong> All performance data is preserved and consolidated</div>
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}