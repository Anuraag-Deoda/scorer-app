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
import { Label } from "./ui/label";
import { Slider } from "./ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogClose, DialogDescription } from "./ui/dialog";
import FieldEditor from "./field-editor"; // Assuming you'll create this component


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
        <Card className="text-center shadow-lg border-2 border-primary/20 bg-gradient-to-br from-primary/5 via-background to-secondary/5 overflow-hidden relative">
  
          
          {/* Live Match Indicator */}
          {match.status === 'inprogress' && (
            <div className="absolute top-2 right-2 flex items-center gap-1 bg-red-500 text-white px-2 py-1 rounded-full text-xs font-bold animate-pulse">
              <div className="w-2 h-2 bg-white rounded-full animate-ping"></div>
              LIVE
            </div>
          )}
          
          <CardHeader className="pb-4 pt-4 relative z-10">
              {/* Match Title */}
              <div className="text-center mb-2">
                <div className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                  {match.status === 'superover' ? '🏏 Super Over' : `${match.oversPerInnings} Over Cricket Match`}
                </div>
                {match.status === 'finished' && (
                  <div className="bg-green-100 dark:bg-green-900/50 border border-green-300 dark:border-green-700 rounded-lg px-3 py-1.5 mb-2">
                    <p className="text-base font-bold text-green-700 dark:text-green-300 animate-pulse">🏆 {match.result}</p>
                  </div>
                )}
              </div>
              
              {/* Teams vs Section - Ultra Compact Layout */}
              <div className="flex items-center justify-between px-3 py-2 bg-gradient-to-r from-muted/20 via-background to-muted/20 rounded-lg border">
                {/* Team 1 - Compact */}
                <div className="flex items-center gap-2">
                  {battingTeam.logo ? (
                    <img
                      src={battingTeam.logo}
                      alt={`${battingTeam.name} logo`}
                      className="w-6 h-6 rounded-full border border-primary/30"
                    />
                  ) : (
                    <div className="w-6 h-6 bg-gradient-to-br from-primary to-primary/80 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {battingTeam.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="font-semibold text-sm truncate max-w-24">{battingTeam.name}</div>
                  </div>
                </div>
                
                {/* Compact Center Info */}
                <div className="flex items-center gap-3">
                  {/* Current Run Rate */}
                  <div className="text-center">
                    <div className="text-xs font-bold text-primary">
                      RR: {(currentInnings.score / (currentInnings.overs + currentInnings.ballsThisOver / 6) || 0).toFixed(1)}
                    </div>
                    {match.currentInnings > 1 && match.status !== 'superover' && (
                      <div className="text-xs text-orange-600 font-medium">
                        Req: {(((match.innings[0].score + 1) - currentInnings.score) / ((match.oversPerInnings - currentInnings.overs - currentInnings.ballsThisOver / 6) || 1)).toFixed(1)}
                      </div>
                    )}
                  </div>
                  
                  {/* VS Badge */}
                  <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white px-2 py-1 rounded-full font-bold text-xs">
                    VS
                  </div>
                  
                  {/* Innings Info */}
                  <div className="text-center">
                    <div className="text-xs font-medium text-muted-foreground">
                      {match.currentInnings > 1 && match.status !== 'superover' ? '2nd Innings' : '1st Innings'}
                    </div>
                    {match.status === 'superover' && (
                      <div className="text-xs font-bold text-red-500">SUPER OVER</div>
                    )}
                  </div>
                </div>
                
                {/* Team 2 - Compact */}
                <div className="flex items-center gap-2">
                  <div>
                    <div className="font-semibold text-sm truncate max-w-24 text-right">{bowlingTeam.name}</div>
                  </div>
                  {bowlingTeam.logo ? (
                    <img
                      src={bowlingTeam.logo}
                      alt={`${bowlingTeam.name} logo`}
                      className="w-6 h-6 rounded-full border border-secondary/30"
                    />
                  ) : (
                    <div className="w-6 h-6 bg-gradient-to-br from-secondary to-secondary/80 rounded-full flex items-center justify-center text-white text-xs font-bold">
                      {bowlingTeam.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              </div>
          </CardHeader>
          <CardContent className="p-4 space-y-4 relative z-10">
            {/* Main Score Display */}
            <div className="relative">
              {/* Score Background Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 via-transparent to-green-500/10 rounded-xl"></div>
              
              <div className="flex justify-center items-center gap-8 relative">
                {/* Current Team Score */}
                <motion.div 
                  className="text-center p-4 rounded-xl bg-gradient-to-br from-primary/10 to-primary/5 border-2 border-primary/20 shadow-xl backdrop-blur-sm"
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.5 }}
                >
                  <div className="flex items-center justify-center gap-2 mb-2">
                    <div className="w-3 h-3 bg-primary rounded-full animate-pulse"></div>
                    <p className="text-sm font-bold text-primary uppercase tracking-wider">{battingTeam.name}</p>
                  </div>
                  <div className="relative">
                    <p className="font-bold text-5xl font-mono bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent flex items-baseline justify-center gap-2">
                      <span>{currentInnings.score}</span>
                      <span className="text-3xl text-destructive/90 font-sans">/{currentInnings.wickets}</span>
                    </p>
                    <div className="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-16 h-1 bg-gradient-to-r from-primary to-secondary rounded-full"></div>
                  </div>
                  <div className="mt-2 flex items-center justify-center gap-2">
                    <div className="bg-muted/50 px-2 py-1 rounded-full">
                      <p className="font-mono text-xs text-muted-foreground">
                        <span className="font-bold">{currentInnings.overs}.{currentInnings.ballsThisOver}</span> overs
                      </p>
                    </div>
                    {currentInnings.overs < match.oversPerInnings && (
                      <div className="bg-blue-100 dark:bg-blue-900/50 px-2 py-1 rounded-full">
                        <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                          {((match.oversPerInnings - currentInnings.overs - (currentInnings.ballsThisOver / 6)) * 6).toFixed(0)} balls left
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
                
                {/* Target Display (2nd Innings) */}
                {match.currentInnings > 1 && match.status !== 'superover' && (
                  <>
                    <motion.div 
                      className="flex flex-col items-center gap-2"
                      animate={{ x: [0, 5, 0] }}
                      transition={{ duration: 2, repeat: Infinity }}
                    >
                      <ChevronsRight className="w-8 h-8 text-orange-500" />
                      <span className="text-xs font-medium text-muted-foreground">Chasing</span>
                    </motion.div>
                    
                    <motion.div 
                      className="text-center p-6 rounded-2xl bg-gradient-to-br from-green-500/10 to-emerald-500/5 border-2 border-green-500/20 shadow-xl backdrop-blur-sm"
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                    >
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <Target className="w-4 h-4 text-green-600" />
                        <p className="text-sm font-bold text-green-600 uppercase tracking-wider">Target</p>
                      </div>
                      <p className="font-bold text-6xl font-mono bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                        {match.innings[0].score + 1}
                      </p>
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground">
                          Need <span className="font-bold text-orange-600">{(match.innings[0].score + 1) - currentInnings.score}</span> runs
                        </p>
                      </div>
                    </motion.div>
                  </>
                )}
              </div>
            </div>
            {/* Cricket Field Separator */}
            <div className="relative flex items-center justify-center my-6">
              <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-border to-transparent"></div>
              <div className="relative bg-background px-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-500 to-green-600 flex items-center justify-center shadow-lg">
                  <div className="w-4 h-4 rounded-full bg-white/20 border border-white/40"></div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-left text-sm">
                {/* On Strike Batsman */}
                <motion.div 
                  className="bg-gradient-to-br from-emerald-50 to-green-50 dark:from-emerald-950/50 dark:to-green-950/50 p-4 rounded-xl shadow-lg border-2 border-emerald-200 dark:border-emerald-800 relative overflow-hidden"
                  whileHover={{ scale: 1.02, y: -2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                    {/* Live indicator for on-strike batsman */}
                    <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full animate-ping"></div>
                    <div className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full"></div>
                    
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full bg-gradient-to-r from-emerald-500 to-green-500 animate-pulse shadow-sm"></div>
                      <p className="font-bold truncate text-emerald-700 dark:text-emerald-300 text-sm">
                        {onStrikeBatsman?.name}<span className="text-red-500 ml-1">*</span>
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xl font-bold text-emerald-800 dark:text-emerald-200">
                        {onStrikeBatsman?.batting.runs} <span className="text-sm text-muted-foreground">({onStrikeBatsman?.batting.ballsFaced})</span>
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <span className="bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 px-1 rounded">
                          {onStrikeBatsman?.batting.fours}×4
                        </span>
                        <span className="bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 px-1 rounded">
                          {onStrikeBatsman?.batting.sixes}×6
                        </span>
                        <span className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 px-1 rounded font-medium">
                          SR: {onStrikeBatsman?.batting.ballsFaced ? ((onStrikeBatsman?.batting.runs / onStrikeBatsman?.batting.ballsFaced) * 100).toFixed(0) : '0'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 bg-emerald-100 dark:bg-emerald-900/50 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-emerald-500 to-green-500" 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((onStrikeBatsman?.batting.runs || 0) / 50 * 100, 100)}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                      ></motion.div>
                    </div>
                </motion.div>
                
                {/* Non-Strike Batsman */}
                <motion.div 
                  className="bg-gradient-to-br from-blue-50 to-sky-50 dark:from-blue-950/50 dark:to-sky-950/50 p-4 rounded-xl shadow-lg border border-blue-200 dark:border-blue-800 relative overflow-hidden"
                  whileHover={{ scale: 1.02, y: -2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full bg-blue-400 shadow-sm"></div>
                      <p className="font-bold truncate text-blue-700 dark:text-blue-300 text-sm">{nonStrikeBatsman?.name}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xl font-bold text-blue-800 dark:text-blue-200">
                        {nonStrikeBatsman?.batting.runs} <span className="text-sm text-muted-foreground">({nonStrikeBatsman?.batting.ballsFaced})</span>
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <span className="bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 px-1 rounded">
                          {nonStrikeBatsman?.batting.fours}×4
                        </span>
                        <span className="bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 px-1 rounded">
                          {nonStrikeBatsman?.batting.sixes}×6
                        </span>
                        <span className="bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 px-1 rounded font-medium">
                          SR: {nonStrikeBatsman?.batting.ballsFaced ? ((nonStrikeBatsman?.batting.runs / nonStrikeBatsman?.batting.ballsFaced) * 100).toFixed(0) : '0'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 bg-blue-100 dark:bg-blue-900/50 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-blue-500 to-sky-500" 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((nonStrikeBatsman?.batting.runs || 0) / 50 * 100, 100)}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
                      ></motion.div>
                    </div>
                </motion.div>
                
                {/* Current Bowler */}
                <motion.div 
                  className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-red-950/50 dark:to-rose-950/50 p-4 rounded-xl shadow-lg border border-red-200 dark:border-red-800 relative overflow-hidden"
                  whileHover={{ scale: 1.02, y: -2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-rose-500 animate-pulse shadow-sm"></div>
                      <p className="font-bold truncate text-red-700 dark:text-red-300 text-sm">{currentBowler?.name || 'N/A'}</p>
                    </div>
                    {currentBowler ? (
                      <div className="space-y-1">
                        <p className="text-xl font-bold text-red-800 dark:text-red-200">
                          {currentBowler?.bowling.wickets}/{currentBowler?.bowling.runsConceded}
                        </p>
                        <div className="flex items-center gap-1 text-xs">
                          <span className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-1 rounded">
                            {Math.floor(currentBowler?.bowling.ballsBowled/6)}.{currentBowler?.bowling.ballsBowled % 6} ov
                          </span>
                          <span className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-1 rounded font-medium">
                            Eco: {currentBowler?.bowling.economyRate.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-sm italic">Select bowler</p>
                    )}
                    <div className="mt-2 h-1.5 bg-red-100 dark:bg-red-900/50 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-red-500 to-rose-500" 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((currentBowler?.bowling.wickets || 0) / 3 * 100, 100)}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: 0.4 }}
                      ></motion.div>
                    </div>
                </motion.div>
                
                {/* Partnership */}
                <motion.div 
                  className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-950/50 dark:to-violet-950/50 p-4 rounded-xl shadow-lg border border-purple-200 dark:border-purple-800 relative overflow-hidden"
                  whileHover={{ scale: 1.02, y: -2 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                    <div className="flex items-center gap-2 mb-2">
                      <PieChart className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      <p className="font-bold text-purple-700 dark:text-purple-300 text-sm">Partnership</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xl font-bold text-purple-800 dark:text-purple-200">
                        {currentInnings.currentPartnership.runs}
                      </p>
                      <div className="flex items-center gap-1 text-xs">
                        <span className="bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 px-1 rounded">
                          {currentInnings.currentPartnership.balls} balls
                        </span>
                        <span className="bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 px-1 rounded font-medium">
                          RR: {currentInnings.currentPartnership.balls > 0 ? (currentInnings.currentPartnership.runs / (currentInnings.currentPartnership.balls / 6)).toFixed(1) : '0.0'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 bg-purple-100 dark:bg-purple-900/50 rounded-full overflow-hidden">
                      <motion.div 
                        className="h-full bg-gradient-to-r from-purple-500 to-violet-500" 
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min((currentInnings.currentPartnership.runs || 0) / 50 * 100, 100)}%` }}
                        transition={{ duration: 1, ease: "easeOut", delay: 0.6 }}
                      ></motion.div>
                    </div>
                </motion.div>
            </div>
             {match.status === 'finished' && (
              <motion.div 
                className="mt-6 text-center"
                initial={{ scale: 0, rotate: -180 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.5 }}
              >
                <div className="inline-flex items-center gap-3 bg-gradient-to-r from-yellow-400 via-orange-500 to-red-500 text-white px-8 py-4 rounded-full shadow-2xl border-4 border-yellow-300">
                  <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                    🏆
                  </div>
                  <span className="text-lg font-bold tracking-wide">Match Complete!</span>
                  <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                    🎉
                  </div>
                </div>
                <Button 
                  onClick={endMatch} 
                  className="mt-4 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white border-0 shadow-lg"
                  size="lg"
                >
                  <PlusCircle className="mr-2" />
                  Start New Match
                </Button>
              </motion.div>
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
    </div>
  )
}
