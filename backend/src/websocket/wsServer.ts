import { WebSocketServer, WebSocket } from 'ws';
import { Server } from 'http';
import { verifyToken } from '../utils/jwt.util.js';
import { connectionManager } from './connectionManager.js';
import { wsHandlers } from './handlers.js';
import { logger } from '../utils/logger.util.js';

export function setupWebSocketServer(server: Server): WebSocketServer {
  const wss = new WebSocketServer({ 
    server,
    path: '/ws',
  });

  // Heartbeat interval (ping clients every 30 seconds)
  const heartbeatInterval = setInterval(() => {
    wss.clients.forEach((ws) => {
      const wsWithAlive = ws as WebSocket & { isAlive?: boolean };
      if (wsWithAlive.isAlive === false) {
        const metadata = connectionManager.getConnectionMetadata(ws as WebSocket);
        if (metadata) {
          connectionManager.disconnect(ws as WebSocket).catch((error) => {
            logger.error('Failed to disconnect during heartbeat', { error });
          });
        }
        return ws.terminate();
      }
      wsWithAlive.isAlive = false;
      ws.ping();
    });
  }, 30000);

  wss.on('connection', (ws: WebSocket, req) => {
    // Extract token from query params
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const token = url.searchParams.get('token');

    if (!token) {
      logger.warn('WebSocket connection rejected: no token');
      ws.close(1008, 'Authentication required');
      return;
    }

    // Verify token
    let userId: string;
    try {
      const payload = verifyToken(token);
      userId = payload.userId;
    } catch (error) {
      logger.warn('WebSocket connection rejected: invalid token');
      ws.close(1008, 'Invalid token');
      return;
    }

    // Extract device info if available
    const device = url.searchParams.get('device') || undefined;

    // Setup connection
    (ws as WebSocket & { isAlive?: boolean }).isAlive = true;
    connectionManager.connect(userId, ws, device).catch((error) => {
      logger.error('Failed to setup connection', { error, userId });
    });

    // Handle pong (response to ping)
    ws.on('pong', () => {
      const wsWithAlive = ws as WebSocket & { isAlive?: boolean };
      wsWithAlive.isAlive = true;
    });

    // Handle incoming messages
    ws.on('message', async (data: Buffer) => {
      try {
        const payload = JSON.parse(data.toString());
        const { event, data: eventData } = payload;

        if (!event || !eventData) {
          logger.warn('Invalid WebSocket message format', { userId });
          return;
        }

        switch (event) {
          case 'join':
            await wsHandlers.handleJoin(ws, userId, eventData);
            break;
          case 'leave':
            await wsHandlers.handleLeave(ws, userId, eventData);
            break;
          case 'message':
            await wsHandlers.handleMessage(ws, userId, eventData);
            break;
          case 'typing':
            await wsHandlers.handleTyping(ws, userId, eventData);
            break;
          case 'read':
            await wsHandlers.handleRead(ws, userId, eventData);
            break;
          case 'presence':
            await wsHandlers.handlePresence(ws, userId, eventData);
            break;
          default:
            logger.warn('Unknown WebSocket event', { event, userId });
        }
      } catch (error) {
        const err = error as Error;
        logger.error('Error handling WebSocket message', { error: err.message, userId });
        ws.send(JSON.stringify({
          event: 'error',
          data: { message: 'Invalid message format' },
        }));
      }
    });

    // Handle disconnect
    ws.on('close', () => {
      connectionManager.disconnect(ws).catch((error) => {
        logger.error('Failed to disconnect', { error, userId });
      });
      logger.debug(`WebSocket connection closed for user ${userId}`);
    });

    // Handle errors
    ws.on('error', (error) => {
      logger.error('WebSocket error', { error, userId });
      connectionManager.disconnect(ws).catch((err) => {
        logger.error('Failed to disconnect on error', { error: err, userId });
      });
    });

    logger.info(`WebSocket connection established for user ${userId}`, { device });
  });

  // Cleanup on server close
  wss.on('close', () => {
    clearInterval(heartbeatInterval);
    logger.info('WebSocket server closed');
  });

  logger.info('WebSocket server initialized');
  return wss;
}
