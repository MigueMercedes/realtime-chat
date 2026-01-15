import { createServer } from 'http';
import { PrismaClient } from '@prisma/client';
import app from './app.js';
import { setupWebSocketServer } from './websocket/wsServer.js';
import { logger } from './utils/logger.util.js';

const PORT = process.env.PORT || 3001;
const prisma = new PrismaClient();

async function main() {
  try {
    // Test database connection
    await prisma.$connect();
    logger.info('Database connected successfully');

    // Create HTTP server
    const server = createServer(app);

    // Setup WebSocket server
    setupWebSocketServer(server);

    // Start server
    server.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
    });

    // Graceful shutdown
    process.on('SIGTERM', async () => {
      logger.info('SIGTERM received, shutting down gracefully');
      server.close(() => {
        logger.info('HTTP server closed');
      });
      await prisma.$disconnect();
      process.exit(0);
    });

    process.on('SIGINT', async () => {
      logger.info('SIGINT received, shutting down gracefully');
      server.close(() => {
        logger.info('HTTP server closed');
      });
      await prisma.$disconnect();
      process.exit(0);
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

main();
