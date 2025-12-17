const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

function normalize(s){ return (s||'').trim().toLowerCase().replace(/\s+/g,' '); }
function firstToken(name){ return normalize(name).split(' ')[0] || ''; }
function teamHasToken(teamName, token){
  const words = normalize(teamName).split(' ');
  return words.includes(token);
}

async function run(){
  try{
    const tournaments = await prisma.tournament.findMany({
      include: { teams: { include: { team: true } } }
    });

    // Build brand index: token -> list of team name occurrences across tournaments
    const brandIndex = new Map(); // token -> Map(teamNameNorm -> count)
    for(const t of tournaments){
      for(const tt of t.teams){
        const tname = tt.team.name;
        const words = normalize(tname).split(' ');
        // consider only first word as brand token candidate
        const token = words[0];
        if(!token) continue;
        if(!brandIndex.has(token)) brandIndex.set(token, new Map());
        const m = brandIndex.get(token);
        const key = normalize(tname);
        m.set(key, (m.get(key)||0)+1);
      }
    }

    // Map canonical brand name per token (most frequent team name across tournaments)
    const canonicalBrand = new Map(); // token -> canonical team name (normalized)
    brandIndex.forEach((counts, token)=>{
      const sorted = Array.from(counts.entries()).sort((a,b)=>b[1]-a[1]);
      if(sorted.length) canonicalBrand.set(token, sorted[0][0]);
    });

    const players = await prisma.player.findMany({ select: { id:true, name:true } });

    for(const p of players){
      const token = firstToken(p.name);
      const canonicalNameNorm = canonicalBrand.get(token);
      if(!canonicalNameNorm) continue;

      // For each tournament, if a team matches canonicalNameNorm, enforce that team
      for(const t of tournaments){
        const teamEntry = t.teams.find(tt => normalize(tt.team.name) === canonicalNameNorm);
        if(!teamEntry) continue;
        const targetTeamId = teamEntry.teamId;

        // Reassign PlayerStats
        const rows = await prisma.playerStats.findMany({ where: { tournamentId: t.id, playerId: p.id } });
        if(rows.length === 0) continue;
        const wrong = rows.filter(r => r.teamId !== targetTeamId);
        if(wrong.length){
          await prisma.playerStats.updateMany({ where: { id: { in: wrong.map(r=>r.id) } }, data: { teamId: targetTeamId } });
        }

        // Rebuild single CH row
        const agg = await prisma.playerStats.aggregate({ where: { tournamentId: t.id, playerId: p.id, teamId: targetTeamId },
          _sum: { runs:true, ballsFaced:true, fours:true, sixes:true, wickets:true, ballsBowled:true, runsConceded:true, maidens:true },
          _count: { id:true }
        });
        const dates = await prisma.playerStats.findMany({ where: { tournamentId: t.id, playerId: p.id, teamId: targetTeamId }, orderBy: { matchDate: 'asc' }, select: { matchDate:true } });
        const joinedDate = dates[0]?.matchDate || new Date();

        await prisma.playerCareerHistory.deleteMany({ where: { playerId: p.id, tournamentId: t.id, NOT: { teamId: targetTeamId } } });
        await prisma.playerTransfer.deleteMany({ where: { playerId: p.id, tournamentId: t.id } });

        await prisma.playerCareerHistory.upsert({
          where: { playerId_tournamentId_teamId: { playerId: p.id, tournamentId: t.id, teamId: targetTeamId } },
          update: {
            matchesPlayed: agg._count.id || 0,
            runs: agg._sum.runs || 0,
            ballsFaced: agg._sum.ballsFaced || 0,
            fours: agg._sum.fours || 0,
            sixes: agg._sum.sixes || 0,
            wickets: agg._sum.wickets || 0,
            ballsBowled: agg._sum.ballsBowled || 0,
            runsConceded: agg._sum.runsConceded || 0,
            maidens: agg._sum.maidens || 0,
            joinedDate,
            leftDate: null,
          },
          create: {
            playerId: p.id,
            tournamentId: t.id,
            teamId: targetTeamId,
            matchesPlayed: agg._count.id || 0,
            runs: agg._sum.runs || 0,
            ballsFaced: agg._sum.ballsFaced || 0,
            fours: agg._sum.fours || 0,
            sixes: agg._sum.sixes || 0,
            wickets: agg._sum.wickets || 0,
            ballsBowled: agg._sum.ballsBowled || 0,
            runsConceded: agg._sum.runsConceded || 0,
            maidens: agg._sum.maidens || 0,
            joinedDate,
            leftDate: null,
          }
        });
      }
    }

    console.log('Enforced canonical brand teams by name across tournaments.');
  }catch(e){
    console.error('Error:', e);
  }finally{
    await prisma.$disconnect();
  }
}

run();
