const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function run() {
  try {
    const tournaments = await prisma.tournament.findMany({
      where: { name: { contains: 'Phase 6' } },
      select: { id: true, name: true, createdDate: true },
    });

    if (tournaments.length === 0) {
      console.log('No tournaments matching "Phase 6" found.');
      return;
    }

    console.log('Deleting tournaments:');
    tournaments.forEach(t => console.log(` - ${t.name} (${t.id})`));

    for (const t of tournaments) {
      await prisma.tournament.delete({ where: { id: t.id } });
      console.log(`Deleted ${t.name} (${t.id})`);
    }
  } catch (e) {
    console.error('Error deleting tournaments:', e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
