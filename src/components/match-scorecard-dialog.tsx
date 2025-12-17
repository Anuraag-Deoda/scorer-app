"use client";

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Match } from '@/types';
import Scoreboard from './scoreboard';

function normalizeForScoreboard(original: Match): Match {
  // Clone to avoid mutating original
  const m: Match = JSON.parse(JSON.stringify(original));

  // Ensure currentInnings is sensible
  if (!m.currentInnings || m.currentInnings < 1) {
    m.currentInnings = (m.status === 'finished' && m.innings.length >= 2) ? 2 : 1;
  }

  m.innings.forEach((inn) => {
    // Defaults
    if (typeof inn.ballsThisOver !== 'number') inn.ballsThisOver = 0 as any;
    if (typeof inn.currentBowler !== 'number') inn.currentBowler = -1 as any;

    // If players look zeroed but we have timeline, rebuild batting/bowling from timeline
    const hasTimeline = Array.isArray(inn.timeline) && inn.timeline.length > 0;
    const battingLooksZero = inn.battingTeam.players.every(p =>
      (p.batting?.runs ?? 0) === 0 && (p.batting?.ballsFaced ?? 0) === 0 &&
      (p.batting?.fours ?? 0) === 0 && (p.batting?.sixes ?? 0) === 0
    );

    if (hasTimeline && battingLooksZero) {
      const batAgg: Record<number, { runs: number; balls: number; fours: number; sixes: number; status: 'not out' | 'out' | 'did not bat' }>
        = {};
      const bowlAgg: Record<number, { balls: number; runs: number; wickets: number; maidens: number }>
        = {};

      // Initialize
      inn.battingTeam.players.forEach(p => {
        batAgg[p.id] = { runs: 0, balls: 0, fours: 0, sixes: 0, status: 'did not bat' };
      });
      inn.bowlingTeam.players.forEach(p => {
        bowlAgg[p.id] = { balls: 0, runs: 0, wickets: 0, maidens: 0 };
      });

      let overBalls = 0;
      let overRuns = 0;

      inn.timeline.forEach((ball: any) => {
        const legal = ball.event !== 'wd' && ball.event !== 'nb';
        const batsmanId = ball.batsmanId;
        const bowlerId = ball.bowlerId;
        const total = (ball.runs || 0) + (ball.extras || 0);

        if (batsmanId in batAgg) {
          if (legal) {
            batAgg[batsmanId].balls += 1;
            batAgg[batsmanId].status = 'not out';
          }
          if (ball.event === 'run') {
            batAgg[batsmanId].runs += (ball.runs || 0);
            if (ball.runs === 4) batAgg[batsmanId].fours += 1;
            if (ball.runs === 6) batAgg[batsmanId].sixes += 1;
          }
          if (ball.isWicket && legal) {
            batAgg[batsmanId].status = 'out';
          }
        }

        if (bowlerId in bowlAgg) {
          if (legal) {
            bowlAgg[bowlerId].balls += 1;
            overBalls += 1;
          }
          bowlAgg[bowlerId].runs += total;
          overRuns += total;
          if (ball.isWicket) {
            bowlAgg[bowlerId].wickets += 1;
          }
          if (overBalls === 6) {
            if (overRuns === 0) bowlAgg[bowlerId].maidens += 1;
            overBalls = 0;
            overRuns = 0;
          }
        }
      });

      // Write back into players
      inn.battingTeam.players.forEach(p => {
        const a = batAgg[p.id];
        if (!a) return;
        p.batting.runs = a.runs;
        p.batting.ballsFaced = a.balls;
        p.batting.fours = a.fours;
        p.batting.sixes = a.sixes;
        if (a.balls > 0) p.batting.status = a.status;
        p.batting.strikeRate = a.balls > 0 ? (a.runs / a.balls) * 100 : 0;
      });
      inn.bowlingTeam.players.forEach(p => {
        const a = bowlAgg[p.id];
        if (!a) return;
        p.bowling.ballsBowled = a.balls;
        p.bowling.runsConceded = a.runs;
        p.bowling.wickets = a.wickets;
        p.bowling.maidens = a.maidens;
        p.bowling.economyRate = a.balls > 0 ? a.runs / (a.balls / 6) : 0;
      });
    }

    // Ensure battingOrder exists
    if (!Array.isArray(inn.battingOrder) || inn.battingOrder.length === 0) {
      inn.battingOrder = inn.battingTeam.players.map((p: any) => p.id);
    }
  });

  return m;
}

export default function MatchScorecardDialog({ trigger, match }: { trigger: React.ReactNode; match: Match }) {
  const [open, setOpen] = useState(false);

  const normalized = open ? normalizeForScoreboard(match) : match;

  return (
    <>
      <div onClick={() => setOpen(true)} className="w-full">{trigger}</div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[95vw] w-full max-h-[95vh] p-0 overflow-hidden">
          <DialogHeader className="px-4 sm:px-6 pt-4 sm:pt-6">
            <DialogTitle className="text-lg sm:text-xl">Match Scorecard</DialogTitle>
          </DialogHeader>
          <div className="p-2 sm:p-4 overflow-hidden">
            <Scoreboard 
              match={normalized}
              setMatch={() => {}}
              onBowlerChange={() => {}}
            />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
