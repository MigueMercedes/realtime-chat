import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { logger } from '../src/utils/logger.util.js';

const prisma = new PrismaClient();

async function initDatabase() {
  try {
    logger.info('Running Prisma migrations...');
    execSync('npx prisma migrate dev --name init', { stdio: 'inherit' });
    
    logger.info('Generating Prisma Client...');
    execSync('npx prisma generate', { stdio: 'inherit' });
    
    logger.info('Database initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize database', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

initDatabase();
