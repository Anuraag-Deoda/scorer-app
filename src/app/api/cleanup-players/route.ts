import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action') || 'check';
    
    if (action === 'check') {
      return await checkDuplicates();
    } else if (action === 'clean') {
      return await cleanupDuplicates();
    } else {
      return NextResponse.json({ error: 'Invalid action. Use ?action=check or ?action=clean' }, { status: 400 });
    }
  } catch (error) {
    console.error('Error in cleanup API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

async function checkDuplicates() {
  try {
    const totalPlayers = await prisma.player.count();
    
    const duplicateNames = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } },
      orderBy: { _count: { id: 'desc' } }
    });
    
    const totalDuplicates = duplicateNames.reduce((sum, dup) => sum + (dup._count.id - 1), 0);
    
    // Get detailed info for top duplicates
    const topDuplicates = await Promise.all(
      duplicateNames.slice(0, 10).map(async (dup) => {
        const players = await prisma.player.findMany({
          where: { name: dup.name },
          select: { id: true, createdAt: true, rating: true },
          orderBy: { id: 'asc' }
        });
        
        return {
          name: dup.name,
          count: dup._count.id,
          players: players
        };
      })
    );
    
    return NextResponse.json({
      totalPlayers,
      duplicateNamesCount: duplicateNames.length,
      totalDuplicates,
      expectedFinalCount: totalPlayers - totalDuplicates,
      topDuplicates,
      summary: `Found ${duplicateNames.length} names with duplicates. ${totalDuplicates} players can be removed.`
    });
    
  } catch (error) {
    console.error('Error checking duplicates:', error);
    return NextResponse.json({ error: 'Failed to check duplicates' }, { status: 500 });
  }
}

async function cleanupDuplicates() {
  try {
    // First get the duplicates info
    const checkResult = await checkDuplicates();
    const checkData = await checkResult.json();
    
    if (checkData.duplicateNamesCount === 0) {
      return NextResponse.json({ 
        message: 'No duplicates found',
        totalPlayers: checkData.totalPlayers,
        deleted: 0
      });
    }
    
    // Get all duplicate names
    const duplicateNames = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } }
    });
    
    let totalDeleted = 0;
    const processedNames = [];
    
    // Process each duplicate name
    for (const duplicate of duplicateNames) {
      const playerName = duplicate.name;
      
      // Get all players with this name, ordered by ID (keep the lowest ID)
      const players = await prisma.player.findMany({
        where: { name: playerName },
        orderBy: { id: 'asc' }
      });
      
      const keepPlayer = players[0];
      const deletePlayerIds = players.slice(1).map(p => p.id);
      
      if (deletePlayerIds.length === 0) continue;
      
      // Update all references to point to the player we're keeping
      for (const deleteId of deletePlayerIds) {
        try {
          // Update PlayerStats
          await prisma.playerStats.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          // Update Ball records
          await prisma.ball.updateMany({
            where: { batsmanId: deleteId },
            data: { batsmanId: keepPlayer.id }
          });
          
          await prisma.ball.updateMany({
            where: { bowlerId: deleteId },
            data: { bowlerId: keepPlayer.id }
          });
          
          await prisma.ball.updateMany({
            where: { fielderId: deleteId },
            data: { fielderId: keepPlayer.id }
          });
          
          // Update TeamPlayer records
          await prisma.teamPlayer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          // Update TournamentTeamPlayer records
          await prisma.tournamentTeamPlayer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          // Handle career history carefully
          const careerHistories = await prisma.playerCareerHistory.findMany({
            where: { playerId: deleteId }
          });
          
          for (const history of careerHistories) {
            const existing = await prisma.playerCareerHistory.findUnique({
              where: {
                playerId_tournamentId_teamId: {
                  playerId: keepPlayer.id,
                  tournamentId: history.tournamentId,
                  teamId: history.teamId,
                }
              }
            });
            
            if (existing) {
              // Merge the data
              await prisma.playerCareerHistory.update({
                where: { id: existing.id },
                data: {
                  matchesPlayed: existing.matchesPlayed + history.matchesPlayed,
                  runs: existing.runs + history.runs,
                  ballsFaced: existing.ballsFaced + history.ballsFaced,
                  fours: existing.fours + history.fours,
                  sixes: existing.sixes + history.sixes,
                  wickets: existing.wickets + history.wickets,
                  ballsBowled: existing.ballsBowled + history.ballsBowled,
                  runsConceded: existing.runsConceded + history.runsConceded,
                  maidens: existing.maidens + history.maidens,
                  manOfMatchAwards: existing.manOfMatchAwards + history.manOfMatchAwards,
                }
              });
              
              await prisma.playerCareerHistory.delete({ where: { id: history.id } });
            } else {
              await prisma.playerCareerHistory.update({
                where: { id: history.id },
                data: { playerId: keepPlayer.id }
              });
            }
          }
          
          // Update achievements and transfers
          await prisma.playerAchievement.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
          await prisma.playerTransfer.updateMany({
            where: { playerId: deleteId },
            data: { playerId: keepPlayer.id }
          });
          
        } catch (error) {
          console.error(`Error updating references for player ${deleteId}:`, error);
        }
      }
      
      // Delete the duplicate players
      const deleteResult = await prisma.player.deleteMany({
        where: { id: { in: deletePlayerIds } }
      });
      
      totalDeleted += deleteResult.count;
      
      processedNames.push({
        name: playerName,
        kept: keepPlayer.id,
        deleted: deletePlayerIds,
        deletedCount: deleteResult.count
      });
    }
    
    // Final count
    const finalPlayerCount = await prisma.player.count();
    
    // Verify no duplicates remain
    const remainingDuplicates = await prisma.player.groupBy({
      by: ['name'],
      _count: { id: true },
      having: { id: { _count: { gt: 1 } } }
    });
    
    return NextResponse.json({
      success: true,
      message: 'Duplicate cleanup completed',
      beforeCount: checkData.totalPlayers,
      afterCount: finalPlayerCount,
      totalDeleted,
      processedNames: processedNames.slice(0, 10), // Show first 10
      remainingDuplicates: remainingDuplicates.length,
      allDuplicatesRemoved: remainingDuplicates.length === 0
    });
    
  } catch (error) {
    console.error('Error during cleanup:', error);
    return NextResponse.json({ error: 'Failed to cleanup duplicates' }, { status: 500 });
  }
}