import { WebSocket } from 'ws';
import { logger } from '../utils/logger.util.js';
import { presenceService } from '../services/presence.service.js';
import { conversationRepository } from '../repositories/conversation.repository.js';

interface ConnectionMetadata {
  userId: string;
  device?: string;
  connectedAt: Date;
}

export class ConnectionManager {
  // Map of userId -> Set of WebSocket connections (multi-device support)
  private activeConnections: Map<string, Set<WebSocket>> = new Map();
  
  // Map of conversationId -> Set of userIds in that room
  private rooms: Map<string, Set<string>> = new Map();
  
  // Map of WebSocket -> ConnectionMetadata
  private connectionMetadata: Map<WebSocket, ConnectionMetadata> = new Map();

  async connect(userId: string, ws: WebSocket, device?: string): Promise<void> {
    // Add to active connections
    if (!this.activeConnections.has(userId)) {
      this.activeConnections.set(userId, new Set());
    }
    this.activeConnections.get(userId)!.add(ws);

    // Store metadata
    this.connectionMetadata.set(ws, {
      userId,
      device,
      connectedAt: new Date(),
    });

    // Update presence in DB
    await presenceService.setOnline(userId, device).catch((error) => {
      logger.error('Failed to update presence on connect', error);
    });

    // Broadcast presence update to all conversations where this user participates
    try {
      const conversations = await conversationRepository.findByUserId(userId);
      for (const conv of conversations) {
        // Get all other participants
        const otherParticipants = conv.participants
          .map(p => p.user_id)
          .filter(id => id !== userId);
        
        // Send presence event to each participant
        for (const participantId of otherParticipants) {
          this.sendToUser(participantId, {
            event: 'presence',
            data: {
              userId,
              status: 'online',
            },
          });
        }
      }
    } catch (error) {
      logger.error('Failed to broadcast presence on connect', error);
    }

    logger.debug(`User ${userId} connected`, { device, totalConnections: this.activeConnections.get(userId)!.size });
  }

  async disconnect(ws: WebSocket): Promise<void> {
    const metadata = this.connectionMetadata.get(ws);
    if (!metadata) return;

    const { userId } = metadata;

    // Remove from active connections
    const userConnections = this.activeConnections.get(userId);
    if (userConnections) {
      userConnections.delete(ws);
      if (userConnections.size === 0) {
        this.activeConnections.delete(userId);
        
        // Update presence to offline if no more connections
        await presenceService.setOffline(userId).catch((error) => {
          logger.error('Failed to update presence on disconnect', error);
        });

        // Get updated presence with last_seen_at
        const updatedPresence = await presenceService.getPresence(userId).catch(() => null);

        // Broadcast presence update to all conversations where this user participates
        try {
          const conversations = await conversationRepository.findByUserId(userId);
          for (const conv of conversations) {
            // Get all other participants
            const otherParticipants = conv.participants
              .map(p => p.user_id)
              .filter(id => id !== userId);
            
            // Send presence event to each participant
            for (const participantId of otherParticipants) {
              this.sendToUser(participantId, {
                event: 'presence',
                data: {
                  userId,
                  status: 'offline',
                  lastSeenAt: updatedPresence?.last_seen_at?.toISOString(),
                },
              });
            }
          }
        } catch (error) {
          logger.error('Failed to broadcast presence on disconnect', error);
        }
      }
    }

    // Remove from all rooms
    for (const [conversationId, userIds] of this.rooms.entries()) {
      userIds.delete(userId);
      if (userIds.size === 0) {
        this.rooms.delete(conversationId);
      }
    }

    // Remove metadata
    this.connectionMetadata.delete(ws);

    logger.debug(`User ${userId} disconnected`);
  }

  joinRoom(userId: string, conversationId: string): void {
    if (!this.rooms.has(conversationId)) {
      this.rooms.set(conversationId, new Set());
    }
    this.rooms.get(conversationId)!.add(userId);
    logger.debug(`User ${userId} joined room ${conversationId}`);
  }

  leaveRoom(userId: string, conversationId: string): void {
    const room = this.rooms.get(conversationId);
    if (room) {
      room.delete(userId);
      if (room.size === 0) {
        this.rooms.delete(conversationId);
      }
    }
    logger.debug(`User ${userId} left room ${conversationId}`);
  }

  isUserInRoom(userId: string, conversationId: string): boolean {
    const room = this.rooms.get(conversationId);
    return room ? room.has(userId) : false;
  }

  broadcastToRoom(conversationId: string, payload: { event: string; data: any }, excludeUserId?: string): void {
    const userIds = this.rooms.get(conversationId);
    if (!userIds || userIds.size === 0) return;

    const message = JSON.stringify(payload);
    let sentCount = 0;

    for (const userId of userIds) {
      if (excludeUserId && userId === excludeUserId) continue;

      const connections = this.activeConnections.get(userId);
      if (connections) {
        for (const ws of connections) {
          if (ws.readyState === WebSocket.OPEN) {
            try {
              ws.send(message);
              sentCount++;
            } catch (error) {
              logger.error(`Failed to send message to user ${userId}`, error);
            }
          }
        }
      }
    }

    logger.debug(`Broadcasted to room ${conversationId}`, { sentCount, totalUsers: userIds.size });
  }

  sendToUser(userId: string, payload: { event: string; data: any }): void {
    const connections = this.activeConnections.get(userId);
    if (!connections || connections.size === 0) return;

    const message = JSON.stringify(payload);
    let sentCount = 0;

    for (const ws of connections) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(message);
          sentCount++;
        } catch (error) {
          logger.error(`Failed to send message to user ${userId}`, error);
        }
      }
    }

    logger.debug(`Sent to user ${userId}`, { sentCount, totalConnections: connections.size });
  }

  getUsersInRoom(conversationId: string): string[] {
    const userIds = this.rooms.get(conversationId);
    return userIds ? Array.from(userIds) : [];
  }

  isUserConnected(userId: string): boolean {
    const connections = this.activeConnections.get(userId);
    return connections !== undefined && connections.size > 0;
  }

  getConnectionMetadata(ws: WebSocket): ConnectionMetadata | undefined {
    return this.connectionMetadata.get(ws);
  }

  getTotalConnections(): number {
    let total = 0;
    for (const connections of this.activeConnections.values()) {
      total += connections.size;
    }
    return total;
  }
}

export const connectionManager = new ConnectionManager();
