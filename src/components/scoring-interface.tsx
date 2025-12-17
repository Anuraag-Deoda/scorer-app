"use client"

import { useState, useEffect, useRef } from 'react';
import type { Match, BallEvent, Team, BallDetails, GenerateMatchCommentaryInput, FielderPlacement, Player, PlayerStats, Tournament } from "@/types"
import { createMatch, processBall, undoLastBall, updateFieldPlacements, getMatchSituation, getPowerplayOvers, handleRainInterruption, selectNextBatsman } from "@/lib/cricket-logic"
import { generateMatchCommentary } from "@/ai/flows/generate-match-commentary";
import { Button } from "../components/ui/button"
import { BallOutcome } from "@/simulation/types";
import { motion } from "framer-motion";
import { PieChart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card"
import Scoreboard from "./scoreboard"
import { Separator } from "./ui/separator"
import CommentaryGenerator from "./commentary-generator"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "./ui/alert-dialog"
import { useToast } from "@/hooks/use-toast"
import { Undo, Flame, PlusCircle, Users, Bot, ChevronsRight, Target, RefreshCw } from "lucide-react"
import ManagePlayersDialog from "./manage-players-dialog";
import MatchTeamsGlobalStats from "./match-teams-global-stats";
import { Label } from "./ui/label";
import { Slider } from "./ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose, DialogDescription } from "./ui/dialog";
import FieldEditor from "./field-editor"; // Assuming you'll create this component
import { loadAllPlayerHistories } from '@/lib/player-stats-store';
import { BarChart3 } from "lucide-react";


type ScoringInterfaceProps = {
  match: Match
  setMatch: (match: Match) => void
  endMatch: () => void
  playerStats: PlayerStats[]
  tournament: Tournament | null
}

const WICKET_TYPES = [
    "Bowled", "Caught", "LBW", "Run Out", "Stumped", "Hit Wicket"
];

export default function ScoringInterface({ match, setMatch, endMatch, playerStats, tournament }: ScoringInterfaceProps) {
  const { toast } = useToast();
  const [isManagePlayersOpen, setIsManagePlayersOpen] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [commentary, setCommentary] = useState<string[]>([]);
  const [wicketTaker, setWicketTaker] = useState<{type: string, fielderId: number | null}>({type: '', fielderId: null});
  const [isFieldEditorOpen, setIsFieldEditorOpen] = useState(false);
  const [aiAggression, setAiAggression] = useState(1.0);
  const [showNextBatsmanSelector, setShowNextBatsmanSelector] = useState(false);
  const [showPlayerData, setShowPlayerData] = useState(false);

  // Support for super over: use superOver.innings if in super over, else normal innings
  const isSuperOver = match.status === 'superover' && match.superOver;
  const superOverInnings = isSuperOver && match.superOver ? match.superOver.innings : null;
  const superOverCurrentInnings = isSuperOver && superOverInnings && match.superOver ? superOverInnings[match.superOver.currentInnings - 1] : null;

  const currentInnings = isSuperOver
    ? superOverCurrentInnings
    : match.innings[match.currentInnings - 1];

  if (!currentInnings) {
    return (
      <div className="p-8 text-center text-lg text-destructive">
        No active innings. Please check match state.
      </div>
    );
  }

  // Choose openers support
  const [opener1, setOpener1] = useState<number | null>(null);
  const [opener2, setOpener2] = useState<number | null>(null);
  const atStartOfInnings = currentInnings.overs === 0 && currentInnings.ballsThisOver === 0 && (currentInnings.timeline?.length ?? 0) === 0;
  const battingChoices = currentInnings.battingTeam.players.filter(p => !p.isSubstitute || p.isImpactPlayer);
  const applyOpeners = () => {
    if (opener1 && opener2 && opener1 !== opener2) {
      const newMatch = JSON.parse(JSON.stringify(match));
      const inn = newMatch.innings[newMatch.currentInnings - 1];
      inn.batsmanOnStrike = opener1;
      inn.batsmanNonStrike = opener2;
      // Reset partnership to reflect the selected openers
      inn.currentPartnership = {
        batsman1: opener1,
        batsman2: opener2,
        runs: 0,
        balls: 0,
      };
      if (Array.isArray(inn.battingOrder)) {
        inn.battingOrder = inn.battingOrder.filter((id: number) => id !== opener1 && id !== opener2);
        inn.battingOrder.unshift(opener2);
        inn.battingOrder.unshift(opener1);
      } else {
        inn.battingOrder = [opener1, opener2];
      }
      setMatch(newMatch);
    }
  };

  const battingTeam = currentInnings.battingTeam;
  const bowlingTeam = currentInnings.bowlingTeam;
  const onStrikeBatsman = battingTeam.players.find(p => p.id === currentInnings.batsmanOnStrike);
  const nonStrikeBatsman = battingTeam.players.find(p => p.id === currentInnings.batsmanNonStrike);
  const currentBowler = bowlingTeam.players.find(p => p.id === currentInnings.currentBowler);

  const handleEvent = (event: BallEvent, runs: number = 0, extras: number = 0, wicketType?: string, fielderId?: number) => {
    if (match.status === 'finished') {
      toast({ title: "Match Finished", description: "This match has already concluded." });
      return;
    }

    if (currentInnings.currentBowler === -1) {
        toast({ variant: "destructive", title: "No Bowler Selected", description: "Please select a bowler for the over." });
        return;
    }

    const bowler = bowlingTeam.players.find(p => p.id === currentInnings.currentBowler);
    if(bowler?.isSubstitute && !bowler.isImpactPlayer) {
      toast({ variant: "destructive", title: "Invalid Bowler", description: "A substitute cannot bowl unless they are an Impact Player." });
      return;
    }

    const newMatchState = processBall(match, { event, runs, extras, wicketType, fielderId });
    if(newMatchState) {
        // Check if we need to select next batsman after wicket
        if (event === 'w' && newMatchState.innings[newMatchState.currentInnings - 1].batsmanOnStrike === -1) {
            setShowNextBatsmanSelector(true);
        }
        
        // Check for rain interruption after manual ball scoring
        if (newMatchState.rainSimulation?.willRain) {
          const currentOver = Math.floor(newMatchState.innings[newMatchState.currentInnings - 1].overs);
          const currentInningsNumber = newMatchState.currentInnings;
          
          // Check if rain should interrupt now
          if (currentOver >= (newMatchState.rainSimulation.interruptionOver || 0) && 
              currentInningsNumber === newMatchState.rainSimulation.interruptionInnings) {
            
            // Apply rain interruption
            const rainInterruptedMatch = handleRainInterruption(newMatchState, currentOver, currentInningsNumber);
            
            // Show rain notification
            if (rainInterruptedMatch.rainSimulation?.rainMessage) {
              toast({
                title: "🌧️ Rain Interruption!",
                description: rainInterruptedMatch.rainSimulation.rainMessage,
                duration: 5000,
              });
            }
            
            setMatch(rainInterruptedMatch);
            return;
          }
        }
        
        setMatch(newMatchState);
    }
  }

  const handleUndo = () => {
    const newMatchState = undoLastBall(match);
    if(newMatchState) {
        setMatch(newMatchState);
        toast({ title: "Undo Successful", description: "Last event has been reversed." });
    } else {
        toast({ variant: "destructive", title: "Undo Failed", description: "No events to undo." });
    }
  }

  const resetMatch = () => {
    const newMatch = createMatch(match.teams as [Team, Team], {
      teamNames: [match.teams[0].name, match.teams[1].name],
      oversPerInnings: match.oversPerInnings,
      toss: match.toss,
      matchType: match.matchType,
    });
    setMatch(newMatch);
    toast({ title: "Match Reset", description: "The match has been reset to its initial state." });
  };

  const handleBowlerChange = (bowlerId: number) => {
    const newMatch = JSON.parse(JSON.stringify(match));
    let newCurrentInnings;

    if (match.status === 'superover' && newMatch.superOver) {
      newCurrentInnings = newMatch.superOver.innings[newMatch.superOver.currentInnings - 1];
    } else {
      newCurrentInnings = newMatch.innings[newMatch.currentInnings - 1];
    }

    if (newCurrentInnings.currentBowler !== -1) {
      toast({ variant: "destructive", title: "Cannot Change Bowler", description: "Bowler can only be changed at the start of an over." });
      return;
    }

    const newBowler = newCurrentInnings.bowlingTeam.players.find((p: any) => p.id === bowlerId);
    if (newBowler?.isSubstitute && !newBowler.isImpactPlayer) {
         toast({ variant: "destructive", title: "Invalid Bowler", description: "A substitute cannot bowl unless they are an Impact Player." });
        return;
    }

    newCurrentInnings.currentBowler = bowlerId;
    setMatch(newMatch);
    
    // Show success message
    toast({ 
      title: "Bowler Selected", 
      description: `${newBowler?.name} will bowl the next over.`,
      duration: 2000
    });
  }

  const handleNextBatsmanSelection = (batsmanId: number) => {
    const newMatchState = selectNextBatsman(match, batsmanId);
    if (newMatchState) {
      setMatch(newMatchState);
      setShowNextBatsmanSelector(false);
      toast({ title: "Next Batsman Selected", description: "The next batsman has been set." });
    } else {
      toast({ variant: "destructive", title: "Selection Failed", description: "Unable to select this batsman." });
    }
  }

  // Calculate TRUE global stats for both teams' players from all tournaments
  const calculateMatchPlayerStats = () => {
    const allPlayers = [...battingTeam.players, ...bowlingTeam.players];
    const globalPlayerHistories = loadAllPlayerHistories();
    
    // Create global stats from the stored player histories across all tournaments
    const globalStats = allPlayers.map(player => {
      const playerHistory = globalPlayerHistories[player.id];
      
      if (playerHistory && playerHistory.stats) {
        // Use actual global stats from all tournaments
        const stats = playerHistory.stats;
        return {
          playerId: player.id,
          playerName: player.name,
          matches: stats.matches,
          runs: stats.runs,
          wickets: stats.wickets,
          ballsFaced: stats.ballsFaced,
          fours: stats.fours,
          sixes: stats.sixes,
          strikeRate: stats.strikeRate,
          economyRate: stats.economyRate,
          maidens: stats.maidens,
          highestScore: Math.max(...playerHistory.recentMatches.map(m => m.runs || 0).concat([player.batting.runs])),
          fifties: Math.floor(stats.runs / 50),
          centuries: Math.floor(stats.runs / 100),
          ballsBowled: stats.ballsBowled,
          teamLogo: player.id <= 11 ? battingTeam.logo : bowlingTeam.logo
        };
      } else {
        // For players with no global history, use current match stats only
        return {
          playerId: player.id,
          playerName: player.name,
          matches: player.batting.runs > 0 || player.bowling.wickets > 0 ? 1 : 0,
          runs: player.batting.runs,
          wickets: player.bowling.wickets,
          ballsFaced: player.batting.ballsFaced,
          fours: player.batting.fours,
          sixes: player.batting.sixes,
          strikeRate: player.batting.ballsFaced > 0 ? (player.batting.runs / player.batting.ballsFaced) * 100 : 0,
          economyRate: player.bowling.ballsBowled > 0 ? (player.bowling.runsConceded / (player.bowling.ballsBowled / 6)) : 0,
          maidens: player.bowling.maidens,
          highestScore: player.batting.runs,
          fifties: Math.floor(player.batting.runs / 50),
          centuries: Math.floor(player.batting.runs / 100),
          ballsBowled: player.bowling.ballsBowled,
          teamLogo: player.id <= 11 ? battingTeam.logo : bowlingTeam.logo
        };
      }
    });
    
    return globalStats;
  };

  const getMatchSummaryForAI = (matchState: Match): string => {
    const situation = getMatchSituation(matchState);
    const innings = matchState.innings[matchState.currentInnings - 1];
    const powerplayOvers = getPowerplayOvers(matchState.matchType);
    const isPowerplay = innings.overs < powerplayOvers;
    const onStrike = innings.battingTeam.players.find(p => p.id === innings.batsmanOnStrike);
    const nonStrike = innings.battingTeam.players.find(p => p.id === innings.batsmanNonStrike);
    const bowler = innings.bowlingTeam.players.find(p => p.id === innings.currentBowler);

    let summary = `Innings ${situation.innings}: ${situation.battingTeamName} are ${innings.score}/${innings.wickets} after ${innings.overs}.${innings.ballsThisOver} overs.`;
    if (isPowerplay) {
      summary += ` It's a powerplay over.`;
    }
    if (situation.isChasing) {
      summary += ` Chasing ${situation.target}, they need ${situation.runsNeeded} runs from ${situation.ballsRemaining} balls.`;
    }
    summary += `\n${onStrike?.name} is on strike with ${onStrike?.batting.runs} runs. ${bowler?.name} is bowling.`;
    return summary;
  }
  
  const handleGenerateCommentary = async (matchStateForCommentary: Match | null, ball: BallDetails, ballNumber?: string) => {
    if (!matchStateForCommentary) return;

    const innings = matchStateForCommentary.innings[matchStateForCommentary.currentInnings - 1];
    const batsman = innings.battingTeam.players.find(p => p.id === innings.batsmanOnStrike)?.name || 'Unknown';
    const bowler = innings.bowlingTeam.players.find(p => p.id === innings.currentBowler)?.name || 'Unknown';
    const fielder = ball.fielderId ? innings.bowlingTeam.players.find(p => p.id === ball.fielderId)?.name : undefined;

    try {
      const result = await generateMatchCommentary({
        ball,
        batsman,
        bowler,
        fielder,
        matchState: getMatchSummaryForAI(matchStateForCommentary),
      });
      const prefix = ballNumber ? `${ballNumber}: ` : '';
      setCommentary((prev) => [`${prefix}${result.commentary}`, ...prev]);
    } catch (error) {
      console.error("Failed to generate commentary", error);
      toast({
        variant: "destructive",
        title: "AI Error",
        description: "Could not generate commentary at this time.",
      });
    }
  };
  
  const handleSimulateOver = async () => {
    if (match.status === 'finished') {
      toast({ variant: "destructive", title: "Cannot Simulate", description: "Match has already finished." });
      return;
    }
    if (currentInnings.currentBowler === -1) {
      toast({ variant: "destructive", title: "Cannot Simulate", description: "Please select a bowler for the over." });
      return;
    }
    setIsSimulating(true);

    try {
      const response = await fetch('/api/simulate-over', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ match, aiAggression }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to simulate over');
      }

      const result = await response.json();

      toast({
        // title: `Simulation Complete (${result.debug.pattern || result.debug.flow})`,
        description: `Strategy: ${result.cost > 0 ? 'AI' : 'Rule-Based'}. Cost: $${result.cost.toFixed(4)}`,
      });

      // 4. Process the results
      let matchState: Match | null = match;
      for (const outcome of result.outcomes) {
        await new Promise(resolve => setTimeout(resolve, 800));
        
        const ballDetails = mapOutcomeToBallDetails(outcome);
        const processedMatchState = processBall(matchState, ballDetails);

        if (processedMatchState) {
          matchState = processedMatchState;
          // If a wicket fell and next batsman is required, prompt and pause the over processing
          const innings = matchState.innings[matchState.currentInnings - 1];
          if (ballDetails.event === 'w' && innings.batsmanOnStrike === -1) {
            setMatch(matchState);
            setShowNextBatsmanSelector(true);
            break; // wait for user to select next batsman
          }
          
          // Check for rain interruption after each ball
          if (matchState.rainSimulation?.willRain) {
            const currentOver = Math.floor(matchState.innings[matchState.currentInnings - 1].overs);
            const currentInningsNumber = matchState.currentInnings;
            
            // Check if rain should interrupt now
            if (currentOver >= (matchState.rainSimulation.interruptionOver || 0) && 
                currentInningsNumber === matchState.rainSimulation.interruptionInnings) {
              
              // Apply rain interruption
              const rainInterruptedMatch = handleRainInterruption(matchState, currentOver, currentInningsNumber);
              matchState = rainInterruptedMatch;
              
              // Show rain notification
              if (rainInterruptedMatch.rainSimulation?.rainMessage) {
                toast({
                  title: "🌧️ Rain Interruption!",
                  description: rainInterruptedMatch.rainSimulation.rainMessage,
                  duration: 5000,
                });
              }
            }
          }
          
          setMatch(matchState);

          if (matchState.status !== 'finished') {
            const ballNum = `${matchState.innings[matchState.currentInnings - 1].overs}.${matchState.innings[matchState.currentInnings - 1].ballsThisOver}`;
            //await handleGenerateCommentary(matchState, ballDetails, ballNum);
            await new Promise(resolve => setTimeout(resolve, 500));
          }
        } else {
          break; // Stop processing if match state is invalid
        }
      }

    } catch (error) {
      console.error("Failed to simulate over", error);
      toast({
        variant: "destructive",
        title: "Simulation Error",
        description: (error as Error).message,
      });
    } finally {
      setIsSimulating(false);
    }
  }

  function mapOutcomeToBallDetails(outcome: BallOutcome): BallDetails {
    switch (outcome.type) {
      case 'DOT':
        return { event: 'run', runs: 0, extras: 0 };
      case 'SINGLE':
        return { event: 'run', runs: 1, extras: 0 };
      case 'DOUBLE':
        return { event: 'run', runs: 2, extras: 0 };
      case 'FOUR':
        return { event: 'run', runs: 4, extras: 0 };
      case 'SIX':
        return { event: 'run', runs: 6, extras: 0 };
      case 'WICKET':
        return { event: 'w', runs: 0, extras: 0, wicketType: outcome.wicketType };
      case 'WIDE':
        return { event: 'wd', runs: 0, extras: 1 };
      case 'NO_BALL':
        return { event: 'nb', runs: 0, extras: 1 };
      case 'BYE':
        return { event: 'b', runs: 0, extras: 1 };
      case 'LEG_BYE':
        return { event: 'lb', runs: 0, extras: 1 };
      default:
        return { event: 'run', runs: 0, extras: 0 };
    }
  }

  const canSimulate = currentInnings.currentBowler !== -1 && match.status === 'inprogress';
  const scoringControlsDisabled = isSimulating || currentInnings.currentBowler === -1 || match.status === 'finished';

  const renderWicketDialog = () => (
    <AlertDialogContent>
        <AlertDialogHeader>
            <AlertDialogTitle>How was the dismissal?</AlertDialogTitle>
            <AlertDialogDescription>
            Select the type of wicket to record it accurately. For Caught, Stumped or Run Out, you will be asked to select a fielder.
            </AlertDialogDescription>
        </AlertDialogHeader>
        {wicketTaker.type === '' ? (
            <div className="grid grid-cols-2 gap-2 my-4">
                {WICKET_TYPES.map(type => (
                    <Button 
                        key={type} 
                        onClick={() => {
                            if (["Caught", "Stumped", "Run Out"].includes(type)) {
                                setWicketTaker({ ...wicketTaker, type })
                            } else {
                                handleEvent('w', 0, 0, type, currentBowler?.id);
                            }
                        }} 
                        className="w-full"
                    >
                        {type}
                    </Button>
                ))}
            </div>
        ) : (
            <div className="space-y-4">
                <Label>Fielder Involved</Label>
                <select 
                    onChange={(e) => setWicketTaker({ ...wicketTaker, fielderId: parseInt(e.target.value) })}
                    className="w-full h-10 border rounded-md px-2 text-sm bg-background"
                >
                    <option value="">Select Fielder</option>
                    {bowlingTeam.players.filter(p => !p.isSubstitute).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <AlertDialogFooter>
                    <AlertDialogCancel onClick={() => setWicketTaker({type: '', fielderId: null})}>Back</AlertDialogCancel>
                    <AlertDialogAction 
                        disabled={!wicketTaker.fielderId}
                        onClick={() => {
                            handleEvent('w', 0, 0, wicketTaker.type, wicketTaker.fielderId ?? undefined);
                            setWicketTaker({type: '', fielderId: null});
                        }}
                    >
                        Confirm Dismissal
                    </AlertDialogAction>
                </AlertDialogFooter>
            </div>
        )}
    </AlertDialogContent>
  );

    // Function to handle saving placements from FieldEditor
    const handleSaveFieldPlacements = (placements: FielderPlacement[]) => {
        const newMatchState = updateFieldPlacements(match, placements);
        setMatch(newMatchState);
        setIsFieldEditorOpen(false); // Close the dialog
        toast({title: "Field Placements Updated", description: "Field settings for the current over have been saved."});
    };


  return (
    <div className="flex flex-col lg:flex-row min-h-screen lg:h-screen gap-4">
      {/* Sticky Left Sidebar */}
      <div className="lg:w-80 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <Card className="shadow-none border-0 bg-muted/40 h-full">
          <CardHeader className="pb-2">
            <CardTitle className="font-sans text-base font-semibold text-center">Scoring Controls</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {atStartOfInnings && (
              <div className="p-2 border rounded bg-muted/30 flex flex-col gap-2">
                <div className="text-xs font-medium">Choose openers</div>
                <div className="flex gap-2 items-center">
                  <select className="border rounded px-2 py-1 text-xs" value={opener1 ?? ''} onChange={(e) => setOpener1(parseInt(e.target.value))}>
                    <option value="">Striker</option>
                    {battingChoices.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <select className="border rounded px-2 py-1 text-xs" value={opener2 ?? ''} onChange={(e) => setOpener2(parseInt(e.target.value))}>
                    <option value="">Non-striker</option>
                    {battingChoices.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <Button size="sm" onClick={applyOpeners} disabled={!opener1 || !opener2 || opener1 === opener2}>Set</Button>
                </div>
              </div>
            )}
            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2, 3].map(runs => (
                <Button key={runs} onClick={() => handleEvent('run', runs)} className="h-12 text-lg font-bold" variant="secondary" disabled={scoringControlsDisabled}>
                  {runs}
                </Button>
              ))}
              {[4, 6].map(runs => (
                <Button key={runs} onClick={() => handleEvent('run', runs)} className="h-12 text-lg font-bold col-span-2" variant={runs === 4 ? 'default' : 'default'} disabled={scoringControlsDisabled}>
                  {runs}
                </Button>
              ))}
               <AlertDialog onOpenChange={(isOpen) => !isOpen && setWicketTaker({ type: '', fielderId: null })}>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="h-12 col-span-full text-base" disabled={scoringControlsDisabled}>Wicket</Button>
                  </AlertDialogTrigger>
                  {renderWicketDialog()}
                </AlertDialog>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              <Button onClick={() => handleEvent('wd', 0, 1)} className="h-8 col-span-2 text-xs" variant="outline" disabled={scoringControlsDisabled}>Wide</Button>
              <Button onClick={() => handleEvent('nb', 0, 1)} className="h-8 col-span-2 text-xs" variant="outline" disabled={scoringControlsDisabled}>No Ball</Button>
              <Button onClick={() => handleEvent('lb', 0, 1)} className="h-8 col-span-2 text-xs" variant="outline" disabled={scoringControlsDisabled}>Leg Bye</Button>
              <Button onClick={() => handleEvent('b', 0, 1)} className="h-8 col-span-2 text-xs" variant="outline" disabled={scoringControlsDisabled}>Bye</Button>
            </div>
             <Separator className="my-2"/>
              <div className="space-y-1">
                <Label htmlFor="ai-aggression" className="text-xs">AI Aggression: {aiAggression.toFixed(1)}</Label>
                <Slider
                  id="ai-aggression"
                  min={0.5}
                  max={1.5}
                  step={0.1}
                  value={[aiAggression]}
                  onValueChange={(value) => setAiAggression(value[0])}
                  className="h-1"
                />
              </div>
              <Button onClick={handleSimulateOver} disabled={!canSimulate || isSimulating} className="w-full h-10" size="sm">
                <Bot className={`mr-1 h-4 w-4 ${isSimulating ? 'animate-spin' : ''}`} />
                {isSimulating ? "Simulating..." : "Simulate Over"}
              </Button>
               <Dialog open={isFieldEditorOpen} onOpenChange={setIsFieldEditorOpen}>
                  <DialogTrigger asChild>
                      <Button variant="outline" className="w-full h-8 text-xs" disabled={isSimulating}><Target className="mr-1 h-3 w-3"/> Field Editor</Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[800px]">
                      <DialogHeader>
                          <DialogTitle>Field Placement Editor</DialogTitle>
                      </DialogHeader>
                       {/* Field Editor Component goes here */}
                       {/* Pass the handleSaveFieldPlacements function to FieldEditor */}
                       <FieldEditor match={match} setMatch={setMatch} onSave={handleSaveFieldPlacements}/>
                       {/* Remove DialogFooter from here as it's now in FieldEditor */}
                  </DialogContent>
              </Dialog>

              {/* Next Batsman Selection Dialog */}
              <Dialog open={showNextBatsmanSelector} onOpenChange={setShowNextBatsmanSelector}>
                  <DialogContent className="sm:max-w-[500px]">
                      <DialogHeader>
                          <DialogTitle>Select Next Batsman</DialogTitle>
                          <DialogDescription>
                              A wicket has fallen. Please select the next batsman to come in.
                          </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-3 max-h-96 overflow-y-auto">
                          {battingTeam.players
                              .filter((p: Player) => 
                                  p.batting.status === 'not out' && 
                                  p.id !== currentInnings.batsmanNonStrike &&
                                  (!p.isSubstitute || p.isImpactPlayer)
                              )
                              .map((player: Player) => (
                                  <Button
                                      key={player.id}
                                      onClick={() => handleNextBatsmanSelection(player.id)}
                                      variant="outline"
                                      className="w-full justify-start h-auto p-3"
                                  >
                                      <div className="text-left">
                                          <div className="font-semibold">{player.name}</div>
                                          <div className="text-sm text-muted-foreground">
                                              {player.role || 'Player'} • Rating: {player.rating || 'N/A'}
                                          </div>
                                      </div>
                                  </Button>
                              ))}
                      </div>
                  </DialogContent>
              </Dialog>

             <div className="grid grid-cols-2 gap-1.5">
                <Button onClick={handleUndo} className="h-8 text-xs" variant="ghost" disabled={isSimulating}><Undo className="mr-1 h-3 w-3"/> Undo</Button>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="h-8 text-xs" disabled={isSimulating}><Flame className="mr-1 h-3 w-3" /> End</Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will end the match and clear all data permanently. You cannot undo this action.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={endMatch}>End Match</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button onClick={resetMatch} className="h-8 text-xs col-span-2" variant="outline" disabled={isSimulating}><RefreshCw className="mr-1 h-3 w-3"/> Reset Match</Button>
             </div>
               <div>
                  <Button onClick={() => setIsManagePlayersOpen(true)} className="w-full h-8 text-xs" variant="outline" disabled={isSimulating}><Users className="mr-1 h-3 w-3"/> Manage Players</Button>
              </div>
          </CardContent>
        </Card>
        
      </div>

      {/* Scrollable Center Content Area */}
      <div className="flex-1 lg:overflow-y-auto lg:h-screen">
        <div className="space-y-4">
        <Card className="shadow-sm border bg-white dark:bg-gray-900 w-full max-w-full">
          {/* Live Match Indicator */}
          {match.status === 'inprogress' && (
            <div className="absolute top-2 right-2 flex items-center gap-1 bg-red-500 text-white px-2 py-1 rounded text-xs font-medium">
              <div className="w-2 h-2 bg-white rounded-full"></div>
              LIVE
            </div>
          )}
          
          <CardHeader className="pb-4 pt-4">
              {/* Match Title */}
              <div className="text-center mb-2">
                <div className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-1">
                  {match.status === 'superover' ? 'Super Over' : `${match.oversPerInnings} Over Cricket Match`}
                </div>
                {match.status === 'finished' && (
                  <div className="bg-green-100 dark:bg-green-900/50 border border-green-300 dark:border-green-700 rounded-lg px-3 py-1.5 mb-2">
                    <p className="text-base font-bold text-green-700 dark:text-green-300">{match.result}</p>
                  </div>
                )}
              </div>
              
              {/* Teams vs Section - Minimalistic Layout */}
              <div className="flex items-center justify-between px-4 py-3 bg-gray-50 dark:bg-gray-800 rounded-lg border">
                {/* Team 1 */}
                <div className="flex items-center gap-2">
                  {battingTeam.logo ? (
                    <img
                      src={battingTeam.logo}
                      alt={`${battingTeam.name} logo`}
                      className="w-6 h-6 rounded-full border"
                    />
                  ) : (
                    <div className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {battingTeam.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="font-semibold text-sm text-gray-900 dark:text-gray-100">{battingTeam.name}</div>
                  <div className="text-xs text-gray-600 dark:text-gray-400">
                    RR: {(currentInnings.score / (currentInnings.overs + currentInnings.ballsThisOver / 6) || 0).toFixed(1)}
                    {match.currentInnings > 1 && match.status !== 'superover' && (
                      <span className="ml-2 text-orange-600">
                        Req: {(((match.innings[0].score + 1) - currentInnings.score) / ((match.oversPerInnings - currentInnings.overs - currentInnings.ballsThisOver / 6) || 1)).toFixed(1)}
                      </span>
                    )}
                  </div>
                </div>
                
                {/* VS Badge and Innings Info */}
                <div className="flex items-center gap-3">
                  <div className="text-center">
                    <div className="text-xs font-medium text-gray-600 dark:text-gray-400">
                      {match.currentInnings > 1 && match.status !== 'superover' ? '2nd Innings' : '1st Innings'}
                    </div>
                    {match.status === 'superover' && (
                      <div className="text-xs font-bold text-red-500">SUPER OVER</div>
                    )}
                  </div>
                  <div className="bg-gray-600 text-white px-2 py-1 rounded font-bold text-xs">
                    VS
                  </div>
                </div>
                
                {/* Team 2 */}
                <div className="flex items-center gap-2">
                  <div className="font-semibold text-sm text-gray-900 dark:text-gray-100 text-right">{bowlingTeam.name}</div>
                  {bowlingTeam.logo ? (
                    <img
                      src={bowlingTeam.logo}
                      alt={`${bowlingTeam.name} logo`}
                      className="w-6 h-6 rounded-full border"
                    />
                  ) : (
                    <div className="w-6 h-6 bg-gray-400 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {bowlingTeam.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
          </CardHeader>
          <CardContent className="p-4 space-y-4">
            {/* Main Score Display */}
            <div className="relative">
              <div className="flex justify-center items-center gap-8 relative">
                {/* Current Team Score */}
                <div className="text-center p-4 rounded-lg border border-gray-300 bg-white dark:bg-gray-800 shadow-sm">
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">{battingTeam.name}</p>
                  </div>
                  <div className="relative">
                    <p className="font-bold text-4xl font-mono text-gray-900 dark:text-gray-100 flex items-baseline justify-center gap-2">
                      <span>{currentInnings.score}</span>
                      <span className="text-2xl text-red-600 font-sans">/{currentInnings.wickets}</span>
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-2">
                    <div className="bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded">
                      <p className="font-mono text-xs text-gray-600 dark:text-gray-400">
                        <span className="font-bold">{currentInnings.overs}.{currentInnings.ballsThisOver}</span> overs
                      </p>
                    </div>
                    {currentInnings.overs < match.oversPerInnings && (
                      <div className="bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded">
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                          {((match.oversPerInnings - currentInnings.overs - (currentInnings.ballsThisOver / 6)) * 6).toFixed(0)} balls left
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Target Display (2nd Innings) */}
                {match.currentInnings > 1 && match.status !== 'superover' && (
                  <>
                    <div className="flex flex-col items-center gap-2">
                      <ChevronsRight className="w-6 h-6 text-gray-500" />
                      <span className="text-xs font-medium text-gray-500">Chasing</span>
                    </div>
                    
                    <div className="text-center p-4 rounded-lg border border-green-300 bg-green-50 dark:bg-green-900/30 shadow-sm">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Target className="w-4 h-4 text-green-600" />
                        <p className="text-sm font-semibold text-green-700 dark:text-green-300">Target</p>
                      </div>
                      <p className="font-bold text-4xl font-mono text-green-800 dark:text-green-200">
                        {match.innings[0].score + 1}
                      </p>
                      <div className="mt-2">
                        <p className="text-xs text-green-600 dark:text-green-400">
                          Need <span className="font-bold">{(match.innings[0].score + 1) - currentInnings.score}</span> runs
                        </p>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-left text-sm">
                {/* On Strike Batsman */}
                <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border-2 border-green-500 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">
                        {onStrikeBatsman?.name}<span className="text-green-600 ml-1">*</span>
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {onStrikeBatsman?.batting.runs} <span className="text-sm text-gray-500">({onStrikeBatsman?.batting.ballsFaced})</span>
                      </p>
                      <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                        <span>{onStrikeBatsman?.batting.fours}×4</span>
                        <span>•</span>
                        <span>{onStrikeBatsman?.batting.sixes}×6</span>
                        <span>•</span>
                        <span>SR: {onStrikeBatsman?.batting.ballsFaced ? ((onStrikeBatsman?.batting.runs / onStrikeBatsman?.batting.ballsFaced) * 100).toFixed(0) : '0'}</span>
                      </div>
                    </div>
                </div>
                
                {/* Non-Strike Batsman */}
                <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-green-300 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-green-300 rounded-full"></div>
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">{nonStrikeBatsman?.name}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {nonStrikeBatsman?.batting.runs} <span className="text-sm text-gray-500">({nonStrikeBatsman?.batting.ballsFaced})</span>
                      </p>
                      <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                        <span>{nonStrikeBatsman?.batting.fours}×4</span>
                        <span>•</span>
                        <span>{nonStrikeBatsman?.batting.sixes}×6</span>
                        <span>•</span>
                        <span>SR: {nonStrikeBatsman?.batting.ballsFaced ? ((nonStrikeBatsman?.batting.runs / nonStrikeBatsman?.batting.ballsFaced) * 100).toFixed(0) : '0'}</span>
                      </div>
                    </div>
                </div>
                
                {/* Current Bowler */}
                <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-gray-300 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">{currentBowler?.name || 'N/A'}</p>
                    </div>
                    {currentBowler ? (
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                          {currentBowler?.bowling.wickets}/{currentBowler?.bowling.runsConceded}
                        </p>
                        <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                          <span>{Math.floor(currentBowler?.bowling.ballsBowled/6)}.{currentBowler?.bowling.ballsBowled % 6} ov</span>
                          <span>•</span>
                          <span>Eco: {currentBowler?.bowling.economyRate.toFixed(1)}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-gray-500 text-sm italic">Select bowler</p>
                    )}
                </div>
                
                {/* Partnership */}
                <div className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-gray-300 shadow-sm">
                    <div className="flex items-center gap-2 mb-2">
                      <PieChart className="w-3 h-3 text-gray-600" />
                      <p className="font-semibold text-sm text-gray-900 dark:text-gray-100">Partnership</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                        {currentInnings.currentPartnership.runs}
                      </p>
                      <div className="flex items-center gap-1 text-xs text-gray-600 dark:text-gray-400">
                        <span>{currentInnings.currentPartnership.balls} balls</span>
                        <span>•</span>
                        <span>RR: {currentInnings.currentPartnership.balls > 0 ? (currentInnings.currentPartnership.runs / (currentInnings.currentPartnership.balls / 6)).toFixed(1) : '0.0'}</span>
                      </div>
                    </div>
                </div>
            </div>
             {match.status === 'finished' && (
              <div className="mt-6 text-center">
                <div className="inline-flex items-center gap-3 bg-green-600 text-white px-6 py-3 rounded-lg shadow-lg">
                  <span className="text-lg font-bold">Match Complete!</span>
                </div>
                <Button 
                  onClick={endMatch} 
                  className="mt-4 bg-blue-600 hover:bg-blue-700 text-white"
                  size="lg"
                >
                  <PlusCircle className="mr-2" />
                  Start New Match
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <Scoreboard match={match} setMatch={setMatch} onBowlerChange={handleBowlerChange} isSimulating={isSimulating} />
            <CommentaryGenerator match={match} commentary={commentary} setCommentary={setCommentary} onGenerateCommentary={() => handleGenerateCommentary(match, match.innings[match.currentInnings - 1].timeline[match.innings[match.currentInnings - 1].timeline.length - 1])} />
        </div>
        
       
        </div>
      </div>
      <ManagePlayersDialog
        isOpen={isManagePlayersOpen}
        onOpenChange={setIsManagePlayersOpen}
        match={match}
        setMatch={setMatch}
       />
       
       {/* Floating Action Button for Global Player Data */}
       <motion.div
         className="fixed bottom-6 right-6 z-40"
         initial={{ scale: 0 }}
         animate={{ scale: 1 }}
         transition={{ type: "spring", stiffness: 260, damping: 20 }}
       >
         <Button
           onClick={() => setShowPlayerData(true)}
           className="w-16 h-16 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-2xl border-4 border-white/20 backdrop-blur-sm transition-all duration-300 hover:scale-110 group"
           size="lg"
         >
           <BarChart3 className="w-8 h-8 group-hover:scale-110 transition-transform" />
         </Button>
         <div className="absolute -top-12 left-1/2 transform -translate-x-1/2 bg-black/80 text-white px-3 py-1 rounded-lg text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
           Global Player Stats
         </div>
       </motion.div>
       
       {/* Global Player Data Display Modal */}
       {showPlayerData && (
         <MatchTeamsGlobalStats
           onClose={() => setShowPlayerData(false)}
           team1={battingTeam}
           team2={bowlingTeam}
           playerStats={playerStats}
         />
       )}
    </div>
  )
}
