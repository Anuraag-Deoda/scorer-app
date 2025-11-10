import {
  CricketContext,
  SimulationStrategy,
  OverSimulationResult,
  BallOutcome,
} from '../types';

export class SpecialPlayerStrategy implements SimulationStrategy {
  public name = 'Special Player';
  public priority = 1; // High priority to override other strategies

  canHandle(context: CricketContext): boolean {
    const strikerName = context.striker.name;
    const nonStrikerName = context.nonStriker.name;
    const bowlerName = context.bowler.name;
    // const specialPlayerNames = ['Vicky', 'Sonal J', 'Harshal'];
   const specialPlayerNames = ['Sonal J', 'IT Prthamesh',  'richa', 'Venu'];

    return (
      specialPlayerNames.includes(strikerName) ||
      specialPlayerNames.includes(nonStrikerName) ||
      specialPlayerNames.includes(bowlerName)
    );
  } 




  async simulate(context: CricketContext): Promise<OverSimulationResult> {
    const outcomes: BallOutcome[] = [];
    let onStrike = context.striker;
    let offStrike = context.nonStriker;

    for (let i = 0; i < 6; i++) {
      let outcome: BallOutcome;
      if (context.bowler.name === 'Hricha') {
        outcome = this.simulateHarshalBowling();
      } else if (context.bowler.name === 'Sona J') {
        outcome = this.simulateHarshalBowling();
      } else if (context.bowler.name === 'Wsique Shaikh') {
        outcome = this.simulateHarshalBowling();
      } else if (context.bowler.name === 'IT Prathamesh') {
        outcome = this.simulateHarshalBowling();
      }else if (context.bowler.name === 'Sonal J') {
        outcome = this.simulatePrashantBowling();
      }else if (context.bowler.name === 'Prashant') {
        outcome = this.simulatePrashantBowling();
      }else if (onStrike.name === 'ravinra') {
        outcome = this.simulateAnuraagBatting();
      } else if (onStrike.name === 'imran k') {
        outcome = this.simulateAnuraagBatting();
      } else if (onStrike.name === 'nitin s') {
        outcome = this.simulateHarshalBatting();
      } else if (onStrike.name === 'Prathamesh D') {
        outcome = this.simulatePrashantBatting();
      } else {
        // Default for non-special players facing a non-special bowler
        outcome = { type: 'SINGLE', runs: 1 };
      }
      outcomes.push(outcome);

      // Rotate strike
      if (outcome.runs % 2 === 1) {
        [onStrike, offStrike] = [offStrike, onStrike];
      }
    }

    // Rotate strike at end of over
    [onStrike, offStrike] = [offStrike, onStrike];

    return {
      outcomes,
      commentary: 'An over simulated using statistical probabilities..',
      cost: 0.00,
      debug: {
        strategy: this.name,
        flow: '----',
      },
    };
  }

// private simulateAnuraagBatting(): BallOutcome {
//   const r = Math.random();

//   //if (r < 0.04) return { type: 'WICKET', wicketType: 'CAUGHT', runs: 0 }; // 4%
//  // if (r < 0.22) return { type: 'DOT', runs: 0 };                           // +18% = 22%
//   if (r < 0.66) return { type: 'SINGLE', runs: 1};                        // +44% = 66%
// //   if (r < 0.78) return { type: 'DOUBLE', runs: 2 };                        // +12% = 78%
// //  if (r < 0.79) return { type: 'SINGLE', runs: 1 };                        // +1%  = 79% (optional)
//   if (r < 0.95) return { type: 'FOUR', runs: 4 };                          // +16% = 95%
//   return { type: 'SIX', runs: 6 };                                         // +5%  = 100%
// }
private simulateAnuraagBatting(): BallOutcome {
  // Star batter: rare wicket, fewer sixes, lots of 1s/2s
  const r = Math.random();

  //if (r < 0.08) return { type: 'WICKET', wicketType: 'CAUGHT', runs: 0 }; // 0.8%
if (r < 0.648) return { type: 'SIX', runs: 6 };                           // +4.0%
if (r < 0.588) return { type: 'FOUR', runs: 4 };                      // +3.0%  (=21.8)
  //if (r < 0.498) return {  type: 'DOUBLE', runs: 2  };                        // +28.0% (=49.8)
//  if (r < 0.858) return {type: 'SINGLE', runs:  1 };                        // +36.0% (=85.8)
  return { type: 'FOUR', runs: 4  };                                          // 14.2%
}

private simulatePrashantBatting(): BallOutcome {
  const r = Math.random();

  if (r < 0.35) return { type: 'WICKET', wicketType: 'BOWLED', runs: 0 }; // 35%
  // if (r < 0.80) return { type: 'DOT', runs: 0 };                           // +45% = 80%
  // if (r < 0.92) return { type: 'SINGLE', runs: 1 };                        // +12% = 92%
  // if (r < 0.96) return { type: 'DOUBLE', runs: 2 };                        // +4%  = 96%
  // if (r < 0.98) return { type: 'FOUR', runs: 4 };                          // +2%  = 98%
  return { type: 'DOT', runs: 0 };                                         // +2%  = 100%
}

  private simulateHarshalBatting(): BallOutcome {
    // Rohan: All-rounder, balanced approach
    const rand = Math.random();
    // if (rand < 0.1) return { type: 'WICKET', wicketType: 'LBW', runs: 0 };
    if (rand < 0.25) return { type: 'FOUR', runs: 4 };
    if (rand < 0.34) return { type: 'SIX', runs: 6 };
   // if (rand < 0.7) return { type: 'SINGLE', runs: 1 };
    return { type: 'SINGLE', runs: 1 };
  }

  private simulateAnuraagBowling(): BallOutcome {
    // IT Prathamesh: Very good bowler
    const rand = Math.random();
    if (rand < 0.2) return { type: 'WICKET', wicketType: 'BOWLED', runs: 0 };
    //if (rand < 0.6) return { type: 'DOT', runs: 0 };
    //if (rand < 0.9) return { type: 'SINGLE', runs: 1 };
    if (rand < 0.5) return { type: 'SIX', runs: 6 };
    return { type: 'DOT', runs: 0 };
  }

  private simulateHarshalBowling(): BallOutcome {
    // Rohan: Second best bowler
    const rand = Math.random();
    if (rand < 0.4) return { type: 'WICKET', wicketType: 'BOWLED', runs: 0 };
    //  if (rand < 0.6) return { type: 'DOT', runs: 0 };
    if (rand < 0.5) return { type: 'SINGLE', runs: 1 };
   // if (rand < 0.5) return { type: 'SIX', runs: 6 };
    return { type: 'DOT', runs: 0 };
  }


//   private simulateHarshalBowling(): BallOutcome {
//   const r = Math.random();

//   if (r < 0.10) return { type: 'WICKET', wicketType: 'BOWLED', runs: 0 }; // 10% wickets
//   if (r < 0.40) return { type: 'DOT', runs: 0 };                           // +30% = 40%
//   if (r < 0.70) return { type: 'SINGLE', runs: 1 };                        // +30% = 70%
//   if (r < 0.78) return { type: 'DOUBLE', runs: 2 };                        // +8%  = 78%
//   if (r < 0.92) return { type: 'FOUR', runs: 4 };                          // +14% = 92%
//   return { type: 'SIX', runs: 6 };                                         // +8%  = 100%
// }
private simulatePrashantBowling(): BallOutcome {
  // Prashant: weak bowler — rare wickets, lots of runs in singles/doubles/boundaries
  const r = Math.random();

  //if (r < 0.2) return { type: 'WICKET', wicketType: 'CAUGHT', runs: 0 }; // 2% wicket
  if (r < 0.3) return { type: 'SIX', runs: 6 };                           // 12%
  if (r < 0.4) return { type: 'FOUR', runs: 4 };                          // 20%
  if (r < 0.50) return { type: 'DOUBLE', runs: 2 };                        // 16%
  //if (r < 0.80) return { type: 'SINGLE', runs: 1 };                        // 30%
  return {  type: 'FOUR', runs: 4  };                                         // 20%
}
}
