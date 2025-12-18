import { NextRequest, NextResponse } from 'next/server';
import { runFlow } from '@genkit-ai/flow';
import { auctionBidStrategy } from '@/ai/flows/auction-bid-strategy';
import { AuctionBidStrategyInputSchema } from '@/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const input = AuctionBidStrategyInputSchema.parse(body);

    const result = await runFlow(auctionBidStrategy, input);

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error('Error in auction-bid API:', error);
    return NextResponse.json({ error: 'Failed to get AI bid decision.' }, { status: 500 });
  }
}
