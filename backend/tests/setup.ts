import { PrismaClient } from '@prisma/client';
import { execSync } from 'child_process';
import { beforeAll, afterAll } from 'vitest';
import { createServer } from 'http';
import app from '../src/app.js';
import { setupWebSocketServer } from '../src/websocket/wsServer.js';

const TEST_DB_PATH = './prisma/test.db';
const TEST_PORT = 3002;

let testServer: ReturnType<typeof createServer> | null = null;
let testPrisma: PrismaClient | null = null;

export async function setupTestServer(): Promise<{ server: ReturnType<typeof createServer>; port: number }> {
  // Set test database URL
  const testDbUrl = `file:${TEST_DB_PATH}`;
  process.env.DATABASE_URL = testDbUrl;
  
  // Run migrations on test database
  try {
    execSync(`npx prisma migrate deploy --schema=./prisma/schema.prisma`, {
      env: { ...process.env, DATABASE_URL: testDbUrl },
      stdio: 'pipe',
    });
  } catch (error) {
    // If migrations fail, try to create the database
    try {
      execSync(`npx prisma db push --schema=./prisma/schema.prisma --skip-generate`, {
        env: { ...process.env, DATABASE_URL: testDbUrl },
        stdio: 'pipe',
      });
    } catch (pushError) {
      // Ignore errors, database might already exist
    }
  }

  // Create Prisma client for tests
  testPrisma = new PrismaClient({
    datasources: {
      db: {
        url: testDbUrl,
      },
    },
  });

  await testPrisma.$connect();

  // Create HTTP server
  testServer = createServer(app);
  setupWebSocketServer(testServer);

  // Start server on test port
  await new Promise<void>((resolve) => {
    testServer!.listen(TEST_PORT, () => {
      resolve();
    });
  });

  return { server: testServer, port: TEST_PORT };
}

export async function teardownTestServer(): Promise<void> {
  if (testServer) {
    await new Promise<void>((resolve) => {
      testServer!.close(() => {
        resolve();
      });
    });
    testServer = null;
  }

  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}

export function getTestPrisma(): PrismaClient {
  if (!testPrisma) {
    throw new Error('Test Prisma client not initialized. Call setupTestServer() first.');
  }
  return testPrisma;
}

export async function cleanupDatabase(): Promise<void> {
  const prisma = getTestPrisma();
  
  // Delete all data in reverse order of dependencies
  await prisma.message.deleteMany();
  await prisma.participant.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.userPresence.deleteMany();
}

// Global setup and teardown
beforeAll(async () => {
  await setupTestServer();
}, 30000); // 30 second timeout for setup

afterAll(async () => {
  await teardownTestServer();
}, 10000); // 10 second timeout for teardown
