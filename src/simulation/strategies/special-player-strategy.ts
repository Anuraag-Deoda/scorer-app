import {
  CricketContext,
  SimulationStrategy,
  OverSimulationResult,
  BallOutcome,
  MatchPhase,
  PressureMetrics,
  MomentumState,
} from '../types';

// Enhanced player statistics interface
interface PlayerStats {
  battingAverage: number;
  strikeRate: number;
  boundaryPercentage: number;
  dotBallPercentage: number;
  wicketProbability: number;
  economyRate: number;
  wicketTakingRate: number;
  pressureHandling: number; // 0-1 scale
  formMultiplier: number; // Recent form factor
}

// Match situation factors
interface SituationFactors {
  pressureFactor: number;
  momentumFactor: number;
  phaseFactor: number;
  matchupFactor: number;
}

export class AdvancedCricketStrategy implements SimulationStrategy {
  public name = 'Advanced Cricket Simulation';
  public priority = 1;

  // Player database with realistic stats
  private playerStats: Map<string, PlayerStats> = new Map([
    ['Siddhu', {
      battingAverage: 58.5,
      strikeRate: 142.3,
      boundaryPercentage: 0.24,
      dotBallPercentage: 0.32,
      wicketProbability: 0.08,
      economyRate: 8.2,
      wicketTakingRate: 0.15,
      pressureHandling: 0.8,
      formMultiplier: 1.1
    }],
    ['Sonal J', {
      battingAverage: 48.5,
      strikeRate: 118.7,
      boundaryPercentage: 0.18,
      dotBallPercentage: 0.45,
      wicketProbability: 0.12,
      economyRate: 7.1,
      wicketTakingRate: 0.22,
      pressureHandling: 0.6,
      formMultiplier: 0.9
    }],
    ['Prashant', {
      battingAverage: 31.8,
      strikeRate: 126.4,
      boundaryPercentage: 0.21,
      dotBallPercentage: 0.38,
      wicketProbability: 0.06,
      economyRate: 9.3,
      wicketTakingRate: 0.08,
      pressureHandling: 0.9,
      formMultiplier: 1.2
    }],
    ['Sandesh', {
      battingAverage: 19.3,
      strikeRate: 98.2,
      boundaryPercentage: 0.12,
      dotBallPercentage: 0.58,
      wicketProbability: 0.18,
      economyRate: 6.8,
      wicketTakingRate: 0.25,
      pressureHandling: 0.4,
      formMultiplier: 0.8
    }]
  ]);

  canHandle(context: CricketContext): boolean {
    return true; // This advanced strategy can handle any context
  }

  async simulate(context: CricketContext): Promise<OverSimulationResult> {
    const outcomes: BallOutcome[] = [];
    let onStrike = context.striker;
    let offStrike = context.nonStriker;
    let commentary = '';

    // Calculate situation factors once per over
    const situationFactors = this.calculateSituationFactors(context);

    for (let ball = 0; ball < 6; ball++) {
      const ballContext = {
        ...context,
        ball: ball + 1,
        striker: onStrike,
        nonStriker: offStrike
      };

      const outcome = this.simulateBall(ballContext, situationFactors);
      outcomes.push(outcome);

      // Generate contextual commentary
      commentary += this.generateBallCommentary(outcome, ball + 1, onStrike, context.bowler);

      // Handle strike rotation
      if (this.shouldRotateStrike(outcome)) {
        [onStrike, offStrike] = [offStrike, onStrike];
      }

      // Break if wicket (for realistic over completion)
      if (outcome.type === 'WICKET') {
        // In real cricket, next batsman comes in
        break;
      }
    }

    // End of over strike rotation
    [onStrike, offStrike] = [offStrike, onStrike];

    return {
      outcomes,
      commentary: commentary.trim(),
      cost: 0,
      debug: {
        strategy: this.name,
        situationFactors,
        finalStrike: { onStrike: onStrike.name, offStrike: offStrike.name }
      }
    };
  }

  private simulateBall(context: CricketContext, factors: SituationFactors): BallOutcome {
    const batsmanStats = this.getPlayerStats(context.striker.name);
    const bowlerStats = this.getPlayerStats(context.bowler.name);

    // Calculate adjusted probabilities based on multiple factors
    const adjustedProbs = this.calculateAdjustedProbabilities(
      batsmanStats,
      bowlerStats,
      factors,
      context
    );

    return this.generateOutcome(adjustedProbs, context);
  }

  private calculateSituationFactors(context: CricketContext): SituationFactors {
    // Pressure factor (0.5 to 2.0)
    const pressureFactor = this.calculatePressureFactor(context.pressure);
    
    // Momentum factor (0.7 to 1.3)
    const momentumFactor = 1 + (context.momentum.battingMomentum * 0.03);
    
    // Phase factor
    const phaseFactor = this.calculatePhaseFactor(context.phase);
    
    // Matchup factor (bowler vs batsman historical performance)
    const matchupFactor = this.calculateMatchupFactor(context.striker, context.bowler);

    return {
      pressureFactor,
      momentumFactor,
      phaseFactor,
      matchupFactor
    };
  }

  private calculatePressureFactor(pressure: PressureMetrics): number {
    let factor = 1.0;
    
    // Required run rate pressure
    const rrDiff = pressure.requiredRunRate - pressure.currentRunRate;
    factor += Math.min(rrDiff * 0.1, 0.5); // Max 0.5 increase
    
    // Dot ball pressure
    factor += Math.min(pressure.dotBallPressure * 0.05, 0.3);
    
    // Boundary pressure
    factor += Math.min(pressure.boundaryPressure * 0.02, 0.2);
    
    // Wickets pressure
    if (pressure.wicketsInHand <= 3) {
      factor += 0.3;
    } else if (pressure.wicketsInHand <= 5) {
      factor += 0.15;
    }

    return Math.min(Math.max(factor, 0.5), 2.0);
  }

  private calculatePhaseFactor(phase: MatchPhase): number {
    switch (phase) {
      case 'POWERPLAY':
        return 1.2; // More aggressive
      case 'MIDDLE_OVERS':
        return 0.9; // Consolidation
      case 'DEATH_OVERS':
        return 1.4; // Very aggressive
      default:
        return 1.0;
    }
  }

  private calculateMatchupFactor(batsman: any, bowler: any): number {
    // Simple matchup logic - can be enhanced with historical data
    const batsmanStats = this.getPlayerStats(batsman.name);
    const bowlerStats = this.getPlayerStats(bowler.name);
    
    // Compare batsman's strike rate with bowler's economy
    const advantage = (batsmanStats.strikeRate / 100) / (bowlerStats.economyRate / 6);
    return Math.min(Math.max(advantage, 0.7), 1.5);
  }

  private calculateAdjustedProbabilities(
    batsmanStats: PlayerStats,
    bowlerStats: PlayerStats,
    factors: SituationFactors,
    context: CricketContext
  ) {
    // Base probabilities from player stats
    let dotProb = batsmanStats.dotBallPercentage;
    let boundaryProb = batsmanStats.boundaryPercentage;
    let wicketProb = batsmanStats.wicketProbability;
    let singleProb = 1 - dotProb - boundaryProb - wicketProb;

    // Apply pressure adjustments
    if (factors.pressureFactor > 1.2) {
      // High pressure: more dots and wickets, fewer boundaries
      dotProb *= 1.2;
      wicketProb *= 1.3;
      boundaryProb *= 0.8;
    } else if (factors.pressureFactor < 0.8) {
      // Low pressure: more boundaries, fewer dots
      boundaryProb *= 1.2;
      dotProb *= 0.8;
    }

    // Apply momentum
    if (factors.momentumFactor > 1.1) {
      boundaryProb *= 1.15;
      dotProb *= 0.9;
    }

    // Apply phase adjustments
    if (context.phase === 'POWERPLAY' || context.phase === 'DEATH_OVERS') {
      boundaryProb *= 1.2;
      wicketProb *= 1.1;
    }

    // Apply bowler's influence
    dotProb += (bowlerStats.economyRate < 7 ? 0.1 : -0.05);
    wicketProb += bowlerStats.wicketTakingRate * 0.3;

    // Apply batsman's pressure handling
    const pressureAdjustment = batsmanStats.pressureHandling;
    if (factors.pressureFactor > 1.2) {
      wicketProb *= (2 - pressureAdjustment); // Better players handle pressure better
    }

    // Apply form
    boundaryProb *= batsmanStats.formMultiplier;
    
    // Normalize probabilities
    const total = dotProb + singleProb + boundaryProb + wicketProb;
    return {
      dot: dotProb / total,
      single: singleProb / total,
      boundary: boundaryProb / total,
      wicket: wicketProb / total
    };
  }

  private generateOutcome(probabilities: any, context: CricketContext): BallOutcome {
    const rand = Math.random();
    let cumulative = 0;

    cumulative += probabilities.wicket;
    if (rand < cumulative) {
      return this.generateWicket(context);
    }

    cumulative += probabilities.dot;
    if (rand < cumulative) {
      return { type: 'DOT', runs: 0 };
    }

    cumulative += probabilities.boundary;
    if (rand < cumulative) {
      return this.generateBoundary(context);
    }

    // Default to single/double
    return this.generateSingleOrDouble();
  }

  private generateWicket(context: CricketContext): BallOutcome {
    const wicketTypes: Array<{ type: any; weight: number }> = [
      { type: 'CAUGHT', weight: 0.4 },
      { type: 'BOWLED', weight: 0.25 },
      { type: 'LBW', weight: 0.2 },
      { type: 'RUN_OUT', weight: 0.1 },
      { type: 'STUMPED', weight: 0.05 }
    ];

    const totalWeight = wicketTypes.reduce((sum, w) => sum + w.weight, 0);
    let rand = Math.random() * totalWeight;

    for (const wicket of wicketTypes) {
      rand -= wicket.weight;
      if (rand <= 0) {
        return { type: 'WICKET', wicketType: wicket.type, runs: 0 };
      }
    }

    return { type: 'WICKET', wicketType: 'CAUGHT', runs: 0 };
  }

  private generateBoundary(context: CricketContext): BallOutcome {
    // 70% fours, 30% sixes in aggressive phases
    const sixProbability = context.phase === 'DEATH_OVERS' ? 0.4 : 0.25;
    return Math.random() < sixProbability 
      ? { type: 'SIX', runs: 6 }
      : { type: 'FOUR', runs: 4 };
  }

  private generateSingleOrDouble(): BallOutcome {
    // 80% singles, 20% doubles
    return Math.random() < 0.8 
      ? { type: 'SINGLE', runs: 1 }
      : { type: 'DOUBLE', runs: 2 };
  }

  private shouldRotateStrike(outcome: BallOutcome): boolean {
    return outcome.runs % 2 === 1;
  }

  private getPlayerStats(playerName: string): PlayerStats {
    return this.playerStats.get(playerName) || this.getDefaultStats();
  }

  private getDefaultStats(): PlayerStats {
    return {
      battingAverage: 25.0,
      strikeRate: 120.0,
      boundaryPercentage: 0.18,
      dotBallPercentage: 0.40,
      wicketProbability: 0.10,
      economyRate: 8.0,
      wicketTakingRate: 0.12,
      pressureHandling: 0.7,
      formMultiplier: 1.0
    };
  }

  private generateBallCommentary(
    outcome: BallOutcome, 
    ballNumber: number, 
    batsman: any, 
    bowler: any
  ): string {
    const batsmanName = batsman.name;
    const bowlerName = bowler.name;

    switch (outcome.type) {
      case 'WICKET':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, ${outcome.wicketType}! ${batsmanName} is dismissed. `;
      case 'SIX':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, SIX! Massive hit from ${batsmanName}. `;
      case 'FOUR':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, FOUR! Beautiful stroke. `;
      case 'DOUBLE':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, good running for two. `;
      case 'SINGLE':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, single taken. `;
      case 'DOT':
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, no run. `;
      default:
        return `${ballNumber}.${ballNumber} ${bowlerName} to ${batsmanName}, ${outcome.runs} run${outcome.runs !== 1 ? 's' : ''}. `;
    }
  }
}