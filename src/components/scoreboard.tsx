"use client";

import { useState } from "react";
import type { Match, Player, Team, Innings, MatchSituation } from "@/types";
import { getMatchSituation, getPowerplayOvers } from "@/lib/cricket-logic";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import InningsSummary from "./innings-summary";
import ManhattanChart from "./manhattan-chart";
import PartnershipAnalysis from "./partnership-analysis";
import WinProbability from "./win-probability";
import PhaseAnalysis from "./phase-analysis";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/components/ui/theme-provider";
import { motion } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  ScoreboardIcon,
  SummaryIcon,
  TimelineIcon,
  RunRateIcon,
  WormIcon,
  FowIcon,
  PartnershipsIcon,
  ManhattanIcon,
  PhasesIcon,
  WinProbIcon,
} from "./scoreboard-icons";
import {
  Tooltip as ShadTooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function ScoreboardContent({
  match,
  setMatch,
  onBowlerChange,
  isSimulating,
}: {
  match: Match;
  setMatch: (match: Match) => void;
  onBowlerChange: (bowlerId: number) => void;
  isSimulating?: boolean;
}) {
  const [activeTab, setActiveTab] = useState("scoreboard");

  // Support for super over: use superOver.innings if in super over, else normal innings
  const isSuperOver = match.status === "superover" && match.superOver;
  const superOverInnings = isSuperOver && match.superOver ? match.superOver.innings : null;
  const superOverCurrentInnings = isSuperOver && superOverInnings && match.superOver ? superOverInnings[match.superOver.currentInnings - 1] : null;

  const innings1 = isSuperOver
    ? superOverInnings && superOverInnings[0]
    : match.innings[0];
  const innings2 = isSuperOver
    ? (superOverInnings && superOverInnings.length > 1 ? superOverInnings[1] : null)
    : (match.innings.length > 1 ? match.innings[1] : null);
  const currentInnings = isSuperOver
    ? superOverCurrentInnings
    : match.innings[match.currentInnings - 1];

  if (!currentInnings || !innings1) {
    return (
      <div className="p-8 text-center text-lg text-destructive">
        No active innings. Please check match state.
      </div>
    );
  }

  const matchSituation = getMatchSituation(match);
  const isFreeHit = currentInnings.isFreeHit;
  const powerplayOvers = getPowerplayOvers(match.matchType);
  const isPowerplay = currentInnings.overs < powerplayOvers;
  const { theme } = useTheme();
  const isMobile = useIsMobile();

  const BattingCard = ({ innings }: { innings: Innings }) => {
    // Use explicit batting order if available, else fallback to old logic
    let playingXI: Player[] = [];
    if (Array.isArray(innings.battingOrder) && innings.battingOrder.length > 0) {
      // Map battingOrder to player objects, filter out missing
      playingXI = innings.battingOrder
        .map(id => innings.battingTeam.players.find((p: Player) => p.id === id))
        .filter((p): p is Player => !!p)
        .filter((p: Player) => !p.isSubstitute || p.isImpactPlayer);
    } else {
      // Fallback: old logic
      playingXI = innings.battingTeam.players
        .filter((p: Player) => !p.isSubstitute || p.isImpactPlayer)
        .sort((a, b) => {
          const hasABatted = a.batting.ballsFaced > 0;
          const hasBBatted = b.batting.ballsFaced > 0;
          if (hasABatted && hasBBatted) return a.id - b.id;
          if (hasABatted && !hasBBatted) return -1;
          if (!hasABatted && hasBBatted) return 1;
          return a.id - b.id;
        });
    }
    const didNotBat = innings.battingTeam.players.filter(
      (p: Player) => p.batting.status === "did not bat" && !p.isSubstitute
    );

    // Calculate team totals and extras
    const totalRuns = innings.score;
    const totalWickets = innings.wickets;
    const totalExtras = innings.timeline.reduce((sum, ball) => {
      if (["wd", "nb", "lb", "b"].includes(ball.event)) {
        return sum + (ball.extras || 0);
      }
      return sum;
    }, 0);

    return (
      <div className="bg-gradient-to-br from-blue-50/50 to-indigo-50/50 dark:from-blue-950/20 dark:to-indigo-950/20 rounded-xl border border-blue-200 dark:border-blue-800 shadow-lg overflow-hidden">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                🏏
              </div>
              <h4 className="text-lg font-bold">Batting Scorecard</h4>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full">
                <span className="text-blue-100">Total:</span>
                <span className="font-bold text-xl">
                  {totalRuns}/{totalWickets}
                </span>
              </div>
              {totalExtras > 0 && (
                <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full">
                  <span className="text-blue-100">Extras:</span>
                  <span className="font-bold">{totalExtras}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Table Section */}
        <div className="p-4">
          <div className="overflow-x-auto -mx-2 sm:mx-0">
            <div className="min-w-full inline-block align-middle">
              <div className="overflow-hidden rounded-lg border border-blue-200 dark:border-blue-800">
                <Table className="min-w-full">
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-blue-100 to-indigo-100 dark:from-blue-900/50 dark:to-indigo-900/50 border-b border-blue-200 dark:border-blue-700">
                      <TableHead className="w-[35%] font-bold text-blue-900 dark:text-blue-100 text-xs sm:text-sm px-3 sm:px-4">
                        Batter
                      </TableHead>
                      <TableHead className="text-left text-blue-800 dark:text-blue-200 text-xs sm:text-sm px-3 sm:px-4">
                        Status
                      </TableHead>
                      <TableHead className="text-right font-bold text-blue-900 dark:text-blue-100 text-xs sm:text-sm px-3 sm:px-4">
                        R
                      </TableHead>
                      <TableHead className="text-right text-blue-800 dark:text-blue-200 text-xs sm:text-sm px-3 sm:px-4">
                        B
                      </TableHead>
                      <TableHead className="text-right text-blue-800 dark:text-blue-200 text-xs sm:text-sm px-3 sm:px-4">
                        4s
                      </TableHead>
                      <TableHead className="text-right text-blue-800 dark:text-blue-200 text-xs sm:text-sm px-3 sm:px-4">
                        6s
                      </TableHead>
                      <TableHead className="text-right text-blue-800 dark:text-blue-200 text-xs sm:text-sm px-3 sm:px-4">
                        SR
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {playingXI
                      .filter((p) => p.batting.status !== "did not bat")
                      .map((player: Player, index: number) => {
                        const isNotOut = player.batting.status === "not out";
                        const hasBatted = player.batting.ballsFaced > 0;
                        const isYetToBat = isNotOut && !hasBatted;
                        const isOnStrike =
                          player.id === currentInnings.batsmanOnStrike &&
                          isNotOut;
                        const isNonStrike =
                          player.id === currentInnings.batsmanNonStrike &&
                          isNotOut;

                        return (
                          <TableRow
                            key={player.id}
                            className={`border-0 text-xs sm:text-sm transition-colors hover:bg-blue-50/50 dark:hover:bg-blue-950/30 ${
                              isOnStrike || isNonStrike ? "bg-gradient-to-r from-green-100 to-emerald-100 dark:from-green-950/40 dark:to-emerald-950/40 border-l-4 border-green-500" : 
                              isNotOut ? "bg-green-50/30 dark:bg-green-950/20" : ""
                            }`}
                          >
                            <TableCell className="font-medium py-3 px-3 sm:px-4">
                              <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                                <span className="truncate font-semibold">{player.name}</span>
                                <div className="flex items-center gap-1">
                                  {(isOnStrike || isNonStrike) && (
                                    <div className="flex items-center gap-1">
                                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                                      <span className="text-red-600 font-bold text-xs">{isOnStrike ? "*" : ""}</span>
                                    </div>
                                  )}
                                  {player.isImpactPlayer && (
                                    <Badge
                                      variant="outline"
                                      className="text-xs px-1 py-0.5 font-normal bg-orange-100 text-orange-700 border-orange-300"
                                    >
                                      IP
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[120px] truncate py-3 px-3 sm:px-4">
                              {player.batting.status === "out"
                                ? player.batting.outDetails
                                : isYetToBat ? "yet to bat" : player.batting.status}
                            </TableCell>
                            <TableCell className="text-right py-3 px-3 sm:px-4 font-bold text-blue-900 dark:text-blue-100">
                              {player.batting.runs}
                            </TableCell>
                            <TableCell className="text-right py-3 px-3 sm:px-4 text-gray-600 dark:text-gray-400">
                              {player.batting.ballsFaced}
                            </TableCell>
                            <TableCell className="text-right py-3 px-3 sm:px-4">
                              <span className="bg-yellow-100 dark:bg-yellow-900/50 text-yellow-700 dark:text-yellow-300 px-2 py-1 rounded-full text-xs font-medium">
                                {player.batting.fours}
                              </span>
                            </TableCell>
                            <TableCell className="text-right py-3 px-3 sm:px-4">
                              <span className="bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300 px-2 py-1 rounded-full text-xs font-medium">
                                {player.batting.sixes}
                              </span>
                            </TableCell>
                            <TableCell className="text-right py-3 px-3 sm:px-4 font-semibold">
                              <span className={`${player.batting.strikeRate > 100 ? 'text-green-600 dark:text-green-400' : player.batting.strikeRate < 80 ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                                {player.batting.strikeRate.toFixed(1)}
                              </span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </div>
        
        {didNotBat.length > 0 && (
          <div className="mx-4 mb-4 p-3 text-xs bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-900/50 dark:to-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
            <p className="font-semibold mb-1 text-gray-700 dark:text-gray-300">Yet to bat:</p>
            <p className="text-muted-foreground leading-tight">
              {didNotBat.map((p) => p.name).join(", ")}
            </p>
          </div>
        )}
      </div>
    );
  };

  const BowlingCard = ({ innings }: { innings: Innings }) => {
    const bowlers = innings.bowlingTeam.players.filter(
      (p: Player) =>
        (!p.isSubstitute || p.isImpactPlayer) && p.bowling.ballsBowled > 0
    );

    return (
      <div className="bg-gradient-to-br from-red-50/50 to-pink-50/50 dark:from-red-950/20 dark:to-pink-950/20 rounded-xl border border-red-200 dark:border-red-800 shadow-lg overflow-hidden">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-red-600 to-rose-600 p-4 text-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              🏐
            </div>
            <h4 className="text-lg font-bold">Bowling Figures</h4>
          </div>
        </div>

        {/* Table Section */}
        <div className="p-4">
          <div className="overflow-x-auto -mx-2 sm:mx-0">
            <div className="min-w-full inline-block align-middle">
              <div className="overflow-hidden rounded-lg border border-red-200 dark:border-red-800">
                <Table className="min-w-full">
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-red-100 to-rose-100 dark:from-red-900/50 dark:to-rose-900/50 border-b border-red-200 dark:border-red-700">
                      <TableHead className="w-[40%] font-bold text-red-900 dark:text-red-100 text-xs sm:text-sm px-3 sm:px-4">
                        Bowler
                      </TableHead>
                      <TableHead className="text-right font-bold text-red-900 dark:text-red-100 text-xs sm:text-sm px-3 sm:px-4">
                        O
                      </TableHead>
                      <TableHead className="text-right text-red-800 dark:text-red-200 text-xs sm:text-sm px-3 sm:px-4">
                        M
                      </TableHead>
                      <TableHead className="text-right text-red-800 dark:text-red-200 text-xs sm:text-sm px-3 sm:px-4">
                        R
                      </TableHead>
                      <TableHead className="text-right font-bold text-red-900 dark:text-red-100 text-xs sm:text-sm px-3 sm:px-4">
                        W
                      </TableHead>
                      <TableHead className="text-right text-red-800 dark:text-red-200 text-xs sm:text-sm px-3 sm:px-4">
                        Econ
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bowlers.map((player: Player) => {
                      const economyColor = player.bowling.economyRate < 6 ? 'text-green-600 dark:text-green-400' : 
                                          player.bowling.economyRate > 8 ? 'text-red-600 dark:text-red-400' : 
                                          'text-gray-700 dark:text-gray-300';
                      const isCurrentBowler = player.id === currentInnings.currentBowler;
                      
                      return (
                        <TableRow
                          key={player.id}
                          className={`border-0 text-xs sm:text-sm transition-colors hover:bg-red-50/50 dark:hover:bg-red-950/30 ${
                            isCurrentBowler ? "bg-gradient-to-r from-red-100 to-rose-100 dark:from-red-950/40 dark:to-rose-950/40 border-l-4 border-red-500" : ""
                          }`}
                        >
                          <TableCell className="font-medium py-3 px-3 sm:px-4">
                            <div className="flex flex-col sm:flex-row sm:items-center gap-1">
                              <span className="truncate font-semibold">{player.name}</span>
                              <div className="flex items-center gap-1">
                                {isCurrentBowler && (
                                  <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                                    <span className="text-red-600 font-bold text-xs">bowling</span>
                                  </div>
                                )}
                                {player.isImpactPlayer && (
                                  <Badge
                                    variant="outline"
                                    className="text-xs px-1 py-0.5 font-normal bg-orange-100 text-orange-700 border-orange-300"
                                  >
                                    IP
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right py-3 px-3 sm:px-4 font-semibold text-gray-700 dark:text-gray-300">
                            {Math.floor(player.bowling.ballsBowled / 6)}.
                            {player.bowling.ballsBowled % 6}
                          </TableCell>
                          <TableCell className="text-right py-3 px-3 sm:px-4 text-gray-600 dark:text-gray-400">
                            {player.bowling.maidens}
                          </TableCell>
                          <TableCell className="text-right py-3 px-3 sm:px-4 text-gray-600 dark:text-gray-400">
                            {player.bowling.runsConceded}
                          </TableCell>
                          <TableCell className="text-right py-3 px-3 sm:px-4">
                            <span className="bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-300 px-2 py-1 rounded-full text-xs font-bold">
                              {player.bowling.wickets}
                            </span>
                          </TableCell>
                          <TableCell className="text-right py-3 px-3 sm:px-4 font-semibold">
                            <span className={economyColor}>
                              {player.bowling.economyRate.toFixed(2)}
                            </span>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const FallOfWickets = ({ innings }: { innings: Innings }) => (
    <div className="bg-gradient-to-br from-red-50/50 to-rose-50/50 dark:from-red-950/20 dark:to-rose-950/20 rounded-xl border border-red-200 dark:border-red-800 shadow-lg overflow-hidden">
      {/* Header Section */}
      <div className="bg-gradient-to-r from-red-600 to-rose-600 p-4 text-white">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
            🔻
          </div>
          <h4 className="text-lg font-bold">Fall of Wickets</h4>
        </div>
        <p className="text-red-100 text-sm mt-1">Wicket progression timeline</p>
      </div>
      
      <div className="p-4 space-y-3">
        {innings.fallOfWickets.map((fow: any, index: number) => (
          <motion.div
            key={index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-between p-3 bg-white dark:bg-red-900/20 rounded-lg border border-red-100 dark:border-red-800/50 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-red-500 to-rose-500 text-white rounded-full flex items-center justify-center font-bold text-sm">
                {fow.wicket}
              </div>
              <div>
                <p className="font-semibold text-red-800 dark:text-red-200 text-sm">
                  {fow.playerOut}
                </p>
                <p className="text-xs text-muted-foreground">
                  Over {fow.over.toFixed(1)}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="font-bold text-lg text-red-700 dark:text-red-300">
                {fow.score}
              </p>
              <p className="text-xs text-muted-foreground">
                Score
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );

  const Timeline = ({ innings }: { innings: Innings }) => {
    const overs = [];
    let currentOver: any[] = [];
    let ballsInOver = 0;

    // Group balls by over
    const ballsByOver: { [key: number]: any[] } = {};
    innings.timeline.forEach((ball) => {
      const overNum = Math.floor(ball.over ?? 0);
      if (!ballsByOver[overNum]) {
        ballsByOver[overNum] = [];
      }
      ballsByOver[overNum].push(ball);
    });

    const sortedOvers = Object.keys(ballsByOver)
      .map(Number)
      .sort((a, b) => b - a);

    return (
      <div className="bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-950/20 rounded-xl border border-amber-200 dark:border-amber-800 shadow-lg overflow-hidden">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-amber-600 to-orange-600 p-4 text-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              📋
            </div>
            <h4 className="text-lg font-bold">Ball-by-Ball Timeline</h4>
          </div>
          <p className="text-amber-100 text-sm mt-1">Over-wise ball progression</p>
        </div>
        
        <div className="p-4 space-y-4 max-h-96 overflow-y-auto">
          {sortedOvers.map((overNum, overIndex) => {
            const bowlerId = ballsByOver[overNum][0]?.bowlerId;
            const bowler = innings.bowlingTeam.players.find(
              (p) => p.id === bowlerId
            );
            return (
              <motion.div
                key={overNum}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="bg-white dark:bg-amber-900/20 rounded-lg p-4 border border-amber-100 dark:border-amber-800/50 hover:shadow-md transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-amber-500 to-orange-500 text-white rounded-full flex items-center justify-center font-bold text-sm">
                      {overNum + 1}
                    </div>
                    <div>
                      <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                        Over {overNum + 1}
                      </p>
                      {bowler && (
                        <p className="text-xs text-muted-foreground">
                          {bowler.name}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-6 gap-2">
                  {ballsByOver[overNum].map((ball, ballIndex) => (
                    <motion.div
                      key={ballIndex}
                      initial={{ scale: 1, opacity: 1 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className={`flex items-center justify-center h-10 w-10 rounded-lg font-bold text-sm border-2 transition-all hover:scale-110 ${
                        ball.event === "w"
                          ? "bg-red-500 text-white border-red-600 shadow-lg shadow-red-500/30"
                          : ""
                      } ${
                        ["wd", "nb", "lb", "b"].includes(ball.event)
                          ? "bg-yellow-400 text-yellow-900 border-yellow-500 shadow-lg shadow-yellow-400/30"
                          : ""
                      } ${
                        ball.runs === 4
                          ? "bg-blue-500 text-white border-blue-600 shadow-lg shadow-blue-500/30"
                          : ""
                      } ${
                        ball.runs === 6
                          ? "bg-green-500 text-white border-green-600 shadow-lg shadow-green-500/30"
                          : ""
                      } ${
                        ball.event === "run" &&
                        ball.runs > 0 &&
                        ball.runs < 4
                          ? "bg-amber-100 dark:bg-amber-800 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-600"
                          : ""
                      } ${
                        ball.event === "run" && ball.runs === 0
                          ? "bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-600"
                          : ""
                      }`}
                    >
                      {ball.display}
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  };

  const BowlerSelection = () => {
    const availableBowlers = currentInnings.bowlingTeam.players.filter(
      (p) => !p.isSubstitute || p.isImpactPlayer
    );

    return (
      <div className="p-6 space-y-4 text-center bg-muted/40 rounded-b-lg">
        <h4 className="font-semibold text-lg">Select Next Bowler</h4>
        <p className="text-muted-foreground text-sm">
          Choose the player to bowl the next over.
        </p>
        <Select onValueChange={(val) => onBowlerChange(parseInt(val, 10))}>
          <SelectTrigger id="bowler-select" className="w-[75%] mx-auto">
            <SelectValue placeholder="Select new bowler" />
          </SelectTrigger>
          <SelectContent>
            {availableBowlers.map((p) => (
              <SelectItem key={p.id} value={p.id.toString()}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  };

  const RunRateChart = () => {
    const getOverByOverScores = (innings: Innings) => {
      const overScores: { over: number; score: number; runRate: number }[] = [];
      if (!innings) return overScores;

      let score = 0;
      let balls = 0;
      const maxOvers = Math.max(innings.overs, 1);

      for (let i = 0; i < maxOvers; i++) {
        const ballsInThisOver = innings.timeline.filter(
          (b) => Math.floor(b.over ?? 0) === i
        );
        const runsInThisOver = ballsInThisOver.reduce(
          (acc, ball) => acc + ball.runs + ball.extras,
          0
        );
        score += runsInThisOver;
        const legalBallsThisOver = ballsInThisOver.filter(
          (b) => b.event !== "wd" && b.event !== "nb"
        ).length;
        balls += legalBallsThisOver;

        if (legalBallsThisOver > 0 || i === 0) {
          const currentOversValue = i + 1;
          const runRate = score / currentOversValue;

          overScores.push({
            over: currentOversValue,
            score: score,
            runRate: isNaN(runRate) ? 0 : runRate,
          });
        }
      }
      return overScores;
    };

    const innings1Scores = getOverByOverScores(innings1);
    const innings2Scores = innings2 ? getOverByOverScores(innings2) : [];

    const chartData = Array.from(
      { length: Math.max(innings1Scores.length, innings2Scores.length) },
      (_, i) => ({
        over: i + 1,
        [innings1.battingTeam.name]: innings1Scores[i]?.runRate,
        [innings2 ? innings2.battingTeam.name : ""]: innings2Scores[i]?.runRate,
      })
    );

    const chartConfig = {
      [innings1.battingTeam.name]: {
        label: innings1.battingTeam.name,
        color: "hsl(var(--chart-1))",
      },
      ...(innings2
        ? {
            [innings2.battingTeam.name]: {
              label: innings2.battingTeam.name,
              color: "hsl(var(--chart-2))",
            },
          }
        : {}),
    };

    return (
      <div className="p-4 h-80 bg-card/50 rounded-md">
        <ChartContainer config={chartConfig} className="w-full h-full">
          <AreaChart
            data={chartData}
            margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="over"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              label={{ value: "Overs", position: "insideBottom", offset: -10 }}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              label={{ value: "Run Rate", angle: -90, position: "insideLeft" }}
            />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent indicator="line" />}
            />
            <Legend align="right" verticalAlign="top" iconType="circle" />
            <defs>
              <linearGradient id="fillTeam1" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="hsl(var(--primary))"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="hsl(var(--primary))"
                  stopOpacity={0.1}
                />
              </linearGradient>
              {innings2 && (
                <linearGradient id="fillTeam2" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="hsl(var(--chart-2))"
                    stopOpacity={0.8}
                  />
                  <stop
                    offset="95%"
                    stopColor="hsl(var(--chart-2))"
                    stopOpacity={0.1}
                  />
                </linearGradient>
              )}
            </defs>
            <Area
              type="monotone"
              dataKey={innings1.battingTeam.name}
              stroke={`hsl(var(--primary))`}
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#fillTeam1)"
              dot={false}
              activeDot={{ r: 6, className: "animate-pulse" }}
            />
            {innings2 && (
              <Area
                type="monotone"
                dataKey={innings2.battingTeam.name}
                stroke={`hsl(var(--chart-2))`}
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#fillTeam2)"
                dot={false}
                activeDot={{ r: 6, className: "animate-pulse" }}
              />
            )}
          </AreaChart>
        </ChartContainer>
      </div>
    );
  };

  const WormGraph = () => {
    const getOverByOverData = (innings: Innings) => {
      const overData: { over: number; score: number; wickets: number }[] = [];
      if (!innings) return overData;

      let score = 0;
      let wickets = 0;
      const maxOvers = Math.max(innings.overs, 1);

      for (let i = 0; i < maxOvers; i++) {
        const ballsInThisOver = innings.timeline.filter(
          (b) => Math.floor(b.over ?? 0) === i
        );
        const runsInThisOver = ballsInThisOver.reduce(
          (acc, ball) => acc + ball.runs + ball.extras,
          0
        );
        const wicketsInThisOver = ballsInThisOver.filter(
          (b) => b.isWicket
        ).length;

        score += runsInThisOver;
        wickets += wicketsInThisOver;

        const legalBallsThisOver = ballsInThisOver.filter(
          (b) => b.event !== "wd" && b.event !== "nb"
        ).length;

        if (legalBallsThisOver > 0 || i === 0) {
          overData.push({
            over: i + 1,
            score: score,
            wickets: wickets,
          });
        }
      }
      return overData;
    };

    const innings1Data = getOverByOverData(innings1);
    const innings2Data = innings2 ? getOverByOverData(innings2) : [];

    const chartData = Array.from(
      { length: Math.max(innings1Data.length, innings2Data.length) },
      (_, i) => {
        const data1 = innings1Data[i];
        const data2 = innings2Data[i];
        return {
          over: i + 1,
          [`${innings1.battingTeam.name}_score`]: data1?.score,
          [`${innings2 ? innings2.battingTeam.name : ""}_score`]: data2?.score,
          [`${innings1.battingTeam.name}_wickets`]: innings1.timeline.filter(
            (b) => b.isWicket && Math.floor(b.over ?? 0) === i
          ),
          [`${innings2 ? innings2.battingTeam.name : ""}_wickets`]: innings2
            ? innings2.timeline.filter(
                (b) => b.isWicket && Math.floor(b.over ?? 0) === i
              )
            : [],
        };
      }
    );

    const chartConfig = {
      [innings1.battingTeam.name]: {
        label: innings1.battingTeam.name,
        color: "hsl(var(--chart-1))",
      },
      ...(innings2
        ? {
            [innings2.battingTeam.name]: {
              label: innings2.battingTeam.name,
              color: "hsl(var(--chart-2))",
            },
          }
        : {}),
    };

    const CustomDot = (props: any) => {
      const { cx, cy, payload, dataKey } = props;
      const teamName = dataKey.split("_")[0];
      const wickets = payload[`${teamName}_wickets`];

      if (wickets && wickets.length > 0) {
        return (
          <g>
            {wickets.map((wicket: any, index: number) => (
              <circle
                key={index}
                cx={cx}
                cy={cy}
                r={5}
                fill="red"
                stroke="white"
                strokeWidth={1}
              />
            ))}
          </g>
        );
      }

      return null;
    };

    return (
      <div className="bg-gradient-to-br from-purple-50/50 to-violet-50/50 dark:from-purple-950/20 dark:to-violet-950/20 rounded-xl border border-purple-200 dark:border-purple-800 shadow-lg overflow-hidden">
        {/* Header Section */}
        <div className="bg-gradient-to-r from-purple-600 to-violet-600 p-4 text-white">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
              🐛
            </div>
            <h4 className="text-lg font-bold">Worm Graph</h4>
          </div>
          <p className="text-purple-100 text-sm mt-1">Progressive score comparison</p>
        </div>
        
        <div className="p-4 h-80">
          <ChartContainer config={chartConfig} className="w-full h-full">
            <AreaChart
              data={chartData}
              margin={{ top: 5, right: 20, left: -10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} className="opacity-30" />
              <XAxis
                dataKey="over"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                className="text-sm font-medium"
                label={{ value: "Overs", position: "insideBottom", offset: -10 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                className="text-sm font-medium"
                label={{ value: "Score", angle: -90, position: "insideLeft" }}
              />
              <ChartTooltip
                cursor={{ strokeDasharray: "3 3" }}
                content={<ChartTooltipContent indicator="line" />}
              />
              <Legend align="right" verticalAlign="top" iconType="circle" />
              <defs>
                <linearGradient id="fillWormTeam1" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0.8}
                  />
                  <stop
                    offset="95%"
                    stopColor="hsl(var(--primary))"
                    stopOpacity={0.1}
                  />
                </linearGradient>
                {innings2 && (
                  <linearGradient id="fillWormTeam2" x1="0" y1="0" x2="0" y2="1">
                    <stop
                      offset="5%"
                      stopColor="hsl(var(--chart-2))"
                      stopOpacity={0.8}
                    />
                    <stop
                      offset="95%"
                      stopColor="hsl(var(--chart-2))"
                      stopOpacity={0.1}
                    />
                  </linearGradient>
                )}
              </defs>
              <Area
                type="monotone"
                dataKey={`${innings1.battingTeam.name}_score`}
                stroke={`hsl(var(--primary))`}
                strokeWidth={3}
                fillOpacity={1}
                fill="url(#fillWormTeam1)"
                dot={<CustomDot />}
                activeDot={{ r: 6, className: "animate-pulse fill-primary stroke-white stroke-2" }}
              />
              {innings2 && (
                <Area
                  type="monotone"
                  dataKey={`${innings2.battingTeam.name}_score`}
                  stroke={`hsl(var(--chart-2))`}
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#fillWormTeam2)"
                  dot={<CustomDot />}
                  activeDot={{ r: 6, className: "animate-pulse fill-chart-2 stroke-white stroke-2" }}
                />
              )}
            </AreaChart>
          </ChartContainer>
        </div>
      </div>
    );
  };

  const showBowlerSelection =
    currentInnings.currentBowler === -1 &&
    (match.status === "inprogress" || match.status === "superover");

  return (
    <Card className="shadow-none border-0 w-full max-w-full">
      {/* <div className="absolute top-2 right-2 z-10">
        <ThemeToggle />
      </div> */}
      <CardContent className="p-0 bg-muted/40 rounded-lg w-full max-w-full overflow-hidden">
        {isFreeHit && (
          <motion.div 
            className="relative bg-gradient-to-r from-orange-600 via-red-600 to-red-700 text-white overflow-hidden"
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 20 }}
          >
            {/* Animated background */}
            <div className="absolute inset-0 bg-gradient-to-r from-orange-400/20 to-red-400/20 animate-pulse"></div>
            
            <div className="relative p-3 text-center">
              <div className="flex items-center justify-center gap-2">
                <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center animate-bounce">
                  🔥
                </div>
                <p className="font-bold text-lg tracking-wider animate-pulse">FREE HIT</p>
                <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center animate-bounce">
                  🔥
                </div>
              </div>
              <p className="text-xs text-orange-100 mt-1">Batter cannot be dismissed (except run out)</p>
            </div>
          </motion.div>
        )}
        {matchSituation.isChasing && (
          <div className="relative bg-gradient-to-r from-blue-600 via-blue-700 to-blue-800 text-white overflow-hidden">
            {/* Animated background pattern */}
            <div className="absolute inset-0 opacity-30">
              <div className="w-full h-full bg-white/5 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.1)_1px,transparent_1px)] bg-[length:20px_20px]"></div>
            </div>
            
            <div className="relative p-4 sm:p-6 text-center">
              {match?.result ? (
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-2 bg-white/20 rounded-full px-4 py-2">
                    🏆 <span className="font-bold text-lg">MATCH RESULT</span>
                  </div>
                  <p className="font-bold text-xl sm:text-2xl text-white drop-shadow-sm">
                    {`${match.result}`}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-2 bg-white/20 rounded-full px-4 py-2">
                    ⚡ <span className="font-semibold text-sm uppercase tracking-wider">LIVE TARGET</span>
                  </div>
                  <div className="space-y-2">
                    <p className="font-bold text-xl sm:text-3xl text-white drop-shadow-sm">
                      {`${matchSituation.battingTeamName} need ${matchSituation.runsNeeded} runs in ${matchSituation.ballsRemaining} balls`}
                    </p>
                    {matchSituation.requiredRunRate !== undefined && (
                      <div className="flex flex-col sm:flex-row sm:justify-center sm:gap-8 gap-2">
                        <div className="bg-white/10 rounded-lg px-4 py-2 backdrop-blur-sm">
                          <p className="text-blue-100 text-xs uppercase tracking-wide">Required Rate</p>
                          <p className="font-bold text-lg text-white">{matchSituation.requiredRunRate.toFixed(2)}</p>
                        </div>
                        <div className="bg-white/10 rounded-lg px-4 py-2 backdrop-blur-sm">
                          <p className="text-blue-100 text-xs uppercase tracking-wide">Current Rate</p>
                          <p className="font-bold text-lg text-white">{matchSituation.currentRunRate?.toFixed(2)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        
        {/* Enhanced run rate display for both innings */}
        {match.status === 'inprogress' && !matchSituation.isChasing && (
          <div className="bg-gradient-to-r from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900 border-b">
            <div className="p-3 sm:p-4 text-center">
              <div className="inline-flex items-center gap-2 bg-white/50 dark:bg-black/20 rounded-full px-4 py-2 mb-2">
                📈 <span className="font-semibold text-sm uppercase tracking-wider">SCORING RATE</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:justify-center sm:gap-8">
                <div className="bg-white/60 dark:bg-black/20 rounded-lg px-4 py-2 backdrop-blur-sm">
                  <p className="text-slate-600 dark:text-slate-300 text-xs uppercase tracking-wide">Current Rate</p>
                  <p className="font-bold text-lg text-slate-800 dark:text-slate-100">{matchSituation.currentRunRate?.toFixed(2)}</p>
                </div>
              </div>
            </div>
          </div>
        )}
        {showBowlerSelection && !isSimulating && (
          <motion.div 
            className="relative bg-gradient-to-r from-yellow-100 via-yellow-50 to-orange-100 dark:from-yellow-900 dark:via-yellow-800 dark:to-orange-900 border-b border-yellow-200 dark:border-yellow-700 overflow-hidden"
            initial={{ y: -30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            {/* Background pattern */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(251,191,36,0.1)_1px,transparent_1px)] bg-[length:20px_20px]"></div>
            
            <div className="relative p-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-3">
                <div className="w-8 h-8 bg-yellow-500 rounded-full flex items-center justify-center animate-bounce">
                  🎯
                </div>
                <h4 className="font-bold text-lg text-yellow-800 dark:text-yellow-200">
                  Select Next Bowler
                </h4>
              </div>
              <p className="text-yellow-700 dark:text-yellow-300 text-sm mb-4">
                Choose the player to bowl the next over.
              </p>
              <Select onValueChange={(val) => onBowlerChange(parseInt(val, 10))}>
                <SelectTrigger className="w-[75%] mx-auto bg-white dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-600 hover:border-yellow-400 transition-colors">
                  <SelectValue placeholder="Select new bowler" />
                </SelectTrigger>
                <SelectContent>
                  {currentInnings.bowlingTeam.players
                    .filter((p) => !p.isSubstitute || p.isImpactPlayer)
                    .map((p) => (
                      <SelectItem key={p.id} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </motion.div>
        )}

        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full max-w-full"
        >
          <TabsList className="grid w-full grid-cols-5 sm:grid-cols-10 rounded-b-none h-auto bg-gradient-to-r from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 border-b border-slate-200 dark:border-slate-700 overflow-x-auto max-w-full shadow-sm">
            <TooltipProvider>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="scoreboard"
                    className="rounded-none rounded-tl-lg min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-blue-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-blue-50 dark:hover:bg-blue-950"
                  >
                    <ScoreboardIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                    {isPowerplay && (
                      <Badge variant="destructive" className="ml-1 text-xs animate-pulse">
                        P
                      </Badge>
                    )}
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Scoreboard</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="summary"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-green-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-green-50 dark:hover:bg-green-950"
                  >
                    <SummaryIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Summary</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="timeline"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-purple-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-purple-50 dark:hover:bg-purple-950"
                  >
                    <TimelineIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Timeline</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="runrate"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-emerald-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-emerald-50 dark:hover:bg-emerald-950"
                  >
                    <RunRateIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Run Rate</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="worm"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-violet-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-violet-50 dark:hover:bg-violet-950"
                  >
                    <WormIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Worm</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="fow"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-red-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-red-50 dark:hover:bg-red-950"
                  >
                    <FowIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Fall of Wickets</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="partnerships"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-orange-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-orange-50 dark:hover:bg-orange-950"
                  >
                    <PartnershipsIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Partnerships</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="manhattan"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-cyan-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-cyan-50 dark:hover:bg-cyan-950"
                  >
                    <ManhattanIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Manhattan</TooltipContent>
              </ShadTooltip>
              <ShadTooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger
                    value="phases"
                    className="rounded-none min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-indigo-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-indigo-50 dark:hover:bg-indigo-950"
                  >
                    <PhasesIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>Phases</TooltipContent>
              </ShadTooltip>
              {match.currentInnings > 1 && (
                <ShadTooltip>
                  <TooltipTrigger asChild>
                    <TabsTrigger
                      value="winprob"
                      className="rounded-none rounded-tr-lg min-w-0 px-2 sm:px-3 text-xs sm:text-sm transition-all duration-200 data-[state=active]:bg-yellow-500 data-[state=active]:text-white data-[state=active]:shadow-md hover:bg-yellow-50 dark:hover:bg-yellow-950"
                    >
                      <WinProbIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                    </TabsTrigger>
                  </TooltipTrigger>
                  <TooltipContent>Win Probability</TooltipContent>
                </ShadTooltip>
              )}
              {match.currentInnings === 1 && (
                <TabsTrigger
                  value=""
                  className="rounded-none rounded-tr-lg invisible min-w-0"
                ></TabsTrigger>
              )}
            </TooltipProvider>
          </TabsList>
          <TabsContent value="summary" className="p-2 sm:p-3">
            <InningsSummary innings={currentInnings} />
          </TabsContent>
          <TabsContent value="scoreboard" className="p-2 sm:p-3 space-y-3">
            <Tabs defaultValue="innings1" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-card rounded-md">
                <TabsTrigger
                  value="innings1"
                  className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                >
                  {innings1.battingTeam.name}
                </TabsTrigger>
                {innings2 && (
                  <TabsTrigger
                    value="innings2"
                    className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                  >
                    {innings2.battingTeam.name}
                  </TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="innings1" className="p-0 pt-3 space-y-3">
                <BattingCard innings={innings1} />
                <BowlingCard innings={innings1} />
              </TabsContent>
              {innings2 && (
                <TabsContent value="innings2" className="p-0 pt-3 space-y-3">
                  <BattingCard innings={innings2} />
                  <BowlingCard innings={innings2} />
                </TabsContent>
              )}
            </Tabs>
          </TabsContent>
          <TabsContent value="timeline" className="p-0">
            <Tabs defaultValue="innings1" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-card rounded-md">
                <TabsTrigger
                  value="innings1"
                  className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                >
                  {innings1.battingTeam.name}
                </TabsTrigger>
                {innings2 && (
                  <TabsTrigger
                    value="innings2"
                    className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                  >
                    {innings2.battingTeam.name}
                  </TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="innings1" className="p-0 pt-3">
                <Timeline innings={innings1} />
              </TabsContent>
              {innings2 && (
                <TabsContent value="innings2" className="p-0 pt-3">
                  <Timeline innings={innings2} />
                </TabsContent>
              )}
            </Tabs>
          </TabsContent>
          <TabsContent value="runrate" className="p-2 sm:p-3">
            <RunRateChart />
          </TabsContent>
          <TabsContent value="worm" className="p-2 sm:p-3">
            <WormGraph />
          </TabsContent>
          <TabsContent value="partnerships" className="p-2 sm:p-3">
            <PartnershipAnalysis match={match} />
          </TabsContent>
          <TabsContent value="manhattan" className="p-2 sm:p-3">
            <ManhattanChart innings={currentInnings} />
          </TabsContent>
          <TabsContent value="phases" className="p-2 sm:p-3">
            <PhaseAnalysis
              innings={currentInnings}
              matchType={match.matchType}
            />
          </TabsContent>
          {match.currentInnings > 1 && (
            <TabsContent value="winprob" className="p-2 sm:p-3">
              <WinProbability match={match} />
            </TabsContent>
          )}
          <TabsContent value="fow" className="p-2 sm:p-3 space-y-3">
            <Tabs defaultValue="innings1" className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-card rounded-md">
                <TabsTrigger
                  value="innings1"
                  className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                >
                  {innings1.battingTeam.name}
                </TabsTrigger>
                {innings2 && (
                  <TabsTrigger
                    value="innings2"
                    className="rounded-md data-[state=active]:bg-primary/10 text-xs sm:text-sm"
                  >
                    {innings2.battingTeam.name}
                  </TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="innings1" className="p-0 pt-3 space-y-3">
                {innings1.fallOfWickets.length > 0 ? (
                  <FallOfWickets innings={innings1} />
                ) : (
                  <p className="p-4 text-center text-muted-foreground text-sm">
                    No wickets have fallen yet.
                  </p>
                )}
              </TabsContent>
              {innings2 && (
                <TabsContent value="innings2" className="p-0 pt-3 space-y-3">
                  {innings2.fallOfWickets.length > 0 ? (
                    <FallOfWickets innings={innings2} />
                  ) : (
                    <p className="p-4 text-center text-muted-foreground text-sm">
                      No wickets have fallen yet.
                    </p>
                  )}
                </TabsContent>
              )}
            </Tabs>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

export default function Scoreboard(props: {
  match: Match;
  setMatch: (match: Match) => void;
  onBowlerChange: (bowlerId: number) => void;
  isSimulating?: boolean;
}) {
  return <ScoreboardContent {...props} />;
}
