const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function clearAndMigrate() {
  try {
    console.log('🧹 Clearing existing career data...');
    
    // Clear existing data
    await prisma.playerStats.deleteMany({});
    await prisma.playerCareerHistory.deleteMany({});
    
    console.log('✅ Cleared existing data');
    
    // Now run the migration via API
    console.log('🔄 Running migration...');
    
    const response = await fetch('http://localhost:3000/api/migrate-tournament-data?action=migrate');
    const result = await response.json();
    
    console.log('📊 Migration result:', JSON.stringify(result, null, 2));
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

clearAndMigrate();