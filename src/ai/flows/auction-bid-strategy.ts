import { defineFlow } from '@genkit-ai/flow';
import { geminiPro } from '@genkit-ai/googleai';
import { generate } from '@genkit-ai/ai';
import { z } from 'zod';
import { AuctionBidStrategyInputSchema, AuctionBidStrategyOutputSchema, PlayerRole } from '../../types';
import { prisma } from '../../lib/prisma';

export const auctionBidStrategy = defineFlow(
  {
    name: 'auctionBidStrategy',
    inputSchema: AuctionBidStrategyInputSchema,
    outputSchema: AuctionBidStrategyOutputSchema,
  },
  async (input) => {
    const { player, team, currentBid, currentBidder } = input;

    const playersInTeam = await prisma.player.findMany({
      where: {
        id: {
          in: team.players,
        },
      },
    });

    const teamComposition = {
      [PlayerRole.Batsman]: playersInTeam.filter(p => p.role === PlayerRole.Batsman).length,
      [PlayerRole.Bowler]: playersInTeam.filter(p => p.role === PlayerRole.Bowler).length,
      [PlayerRole.AllRounder]: playersInTeam.filter(p => p.role === PlayerRole.AllRounder).length,
      [PlayerRole.WicketKeeper]: playersInTeam.filter(p => p.role === PlayerRole.WicketKeeper).length,
    };

    const prompt = `
      You are an expert cricket team manager participating in a player auction.
      Your task is to decide whether to bid for a player based on their stats, your team's needs, and your budget.

      **Player Profile:**
      - Name: ${player.name}
      - Role: ${player.role}
      - Rating: ${player.rating}
      - Base Price: ${player.basePrice}
      - Batting Stats: Runs - ${player.batting.runs}, SR - ${player.batting.strikeRate.toFixed(2)}
      - Bowling Stats: Wickets - ${player.bowling.wickets}, Economy - ${player.bowling.economyRate.toFixed(2)}

      **Your Team's Status:**
      - Team Name: ${team.name}
      - Purse Remaining: ${team.purse}
      - Players in Squad: ${team.players.length} / ${team.maxPlayers}
      - Squad Composition: ${teamComposition[PlayerRole.Batsman]} batsmen, ${teamComposition[PlayerRole.Bowler]} bowlers, ${teamComposition[PlayerRole.AllRounder]} all-rounders, ${teamComposition[PlayerRole.WicketKeeper]} wicket-keepers

      **Auction Situation:**
      - Current Bid: ${currentBid}
      - Current Bidder: ${currentBidder || 'None'}

      **Your Strategy:**
      1.  **Assess Player Value:** Based on the player's rating and stats, determine their worth. A higher rating, high strike rate for batsmen, and low economy for bowlers are valuable.
      2.  **Analyze Team Needs:** Do you need a player in this role? If your squad is short on bowlers, a good bowler is a priority.
      3.  **Budget Management:**
          - Calculate a maximum bid you should place for this player. A reasonable max bid might be around 1.5x to 2.5x of their base price, depending on their quality and your team's needs.
          - Never bid if the bid amount exceeds your team's purse.
          - Be strategic. You still need to buy ${team.maxPlayers - team.players.length} more players with the remaining purse.
      4.  **Bidding Tactic:**
          - If the current bid is well below your calculated maximum bid, place a small incremental bid (e.g., 0.5 or 1 unit higher).
          - If another team is bidding against you, you can be slightly more aggressive, but be careful not to overpay.
          - You can bid up to 7.5% over your calculated max bid if you believe the player is essential for your team.
      5.  **Decision:**
          - If you decide to bid, the bidAmount must be greater than the currentBid.
          - If you decide not to bid, your decision is 'PASS'.

      Based on this information, what is your decision?
    `;

    const result = await generate({
      model: geminiPro,
      prompt,
      output: {
        schema: AuctionBidStrategyOutputSchema,
      },
    });

    return result.output || { decision: 'PASS', reasoning: 'AI failed to make a decision.' };
  }
);
