import { WebSocket } from 'ws';
import { connectionManager } from './connectionManager.js';
import { messageService } from '../services/message.service.js';
import { typingService } from '../services/typing.service.js';
import { presenceService } from '../services/presence.service.js';
import { participantRepository } from '../repositories/participant.repository.js';
import { messageRepository } from '../repositories/message.repository.js';
import { conversationRepository } from '../repositories/conversation.repository.js';
import { logger } from '../utils/logger.util.js';
import { z } from 'zod';
import { validate } from '../utils/validation.util.js';

const joinSchema = z.object({
  conversationId: z.string(),
});

const messageSchema = z.object({
  conversationId: z.string(),
  content: z.string().min(1),
  messageType: z.enum(['text', 'image', 'file', 'system']).optional(),
  replyToId: z.string().optional(),
});

const typingSchema = z.object({
  conversationId: z.string(),
  isTyping: z.boolean(),
});

const readSchema = z.object({
  conversationId: z.string(),
  messageId: z.string().optional(),
});

const presenceSchema = z.object({
  status: z.enum(['online', 'away', 'offline']),
});

export class WSHandlers {
  async handleJoin(ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const { conversationId } = validate(joinSchema, data);

      // Verify user is participant
      const isParticipant = await participantRepository.isParticipant(conversationId, userId);
      if (!isParticipant) {
        this.sendError(ws, 'Permission denied: not a participant');
        return;
      }

      // Join room
      connectionManager.joinRoom(userId, conversationId);

      // Notify others in room
      connectionManager.broadcastToRoom(
        conversationId,
        {
          event: 'participant_joined',
          data: { userId, conversationId },
        },
        userId
      );

      logger.debug(`User ${userId} joined conversation ${conversationId}`);
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling join', { error: err.message, userId });
      this.sendError(ws, err.message);
    }
  }

  async handleLeave(ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const { conversationId } = validate(joinSchema, data);

      connectionManager.leaveRoom(userId, conversationId);

      // Notify others in room
      connectionManager.broadcastToRoom(
        conversationId,
        {
          event: 'participant_left',
          data: { userId, conversationId },
        },
        userId
      );

      logger.debug(`User ${userId} left conversation ${conversationId}`);
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling leave', { error: err.message, userId });
      this.sendError(ws, err.message);
    }
  }

  async handleMessage(ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const messageData = validate(messageSchema, data) as {
        conversationId: string;
        content: string;
        messageType?: string;
        replyToId?: string;
      };

      // Create message
      const message = await messageService.createMessage({
        conversationId: messageData.conversationId,
        senderId: userId,
        content: messageData.content,
        messageType: messageData.messageType,
        replyToId: messageData.replyToId,
      });

      // Get conversation to find all participants
      const conversation = await conversationRepository.findById(messageData.conversationId);
      
      const messagePayload = {
        event: 'message',
        data: {
          id: message.id,
          conversationId: message.conversation_id,
          senderId: message.sender_id,
          content: message.content,
          messageType: message.message_type,
          replyToId: message.reply_to_id,
          timestamp: message.created_at.toISOString(),
          isEdited: message.is_edited,
        },
      };

      // Broadcast to all participants in room (for real-time updates)
      // Exclude sender from broadcast, but send directly to sender to replace optimistic message
      connectionManager.broadcastToRoom(
        messageData.conversationId,
        messagePayload,
        userId // Exclude sender from broadcast
      );

      // Send message to sender to replace optimistic message
      connectionManager.sendToUser(userId, messagePayload);

      // Also send to all participants who are not in the room (offline or not joined)
      if (conversation) {
        const participantIds = conversation.participants.map(p => p.user_id);
        for (const participantId of participantIds) {
          if (participantId !== userId) {
            // Check if user is in room, if not, send directly
            const isInRoom = connectionManager.isUserInRoom(participantId, messageData.conversationId);
            if (!isInRoom) {
              connectionManager.sendToUser(participantId, messagePayload);
            }
          }
        }
      }

      logger.debug(`Message created by ${userId} in conversation ${messageData.conversationId}`);
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling message', { error: err.message, userId });
      this.sendError(ws, err.message);
    }
  }

  async handleTyping(_ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const { conversationId, isTyping } = validate(typingSchema, data) as {
        conversationId: string;
        isTyping: boolean;
      };

      // Verify user is participant
      const isParticipant = await participantRepository.isParticipant(conversationId, userId);
      if (!isParticipant) {
        return; // Silently ignore
      }

      if (isTyping) {
        typingService.setTyping(conversationId, userId, () => {
          connectionManager.broadcastToRoom(
            conversationId,
            {
              event: 'typing',
              data: { conversationId, userId, isTyping: true },
            },
            userId
          );
        });
      } else {
        typingService.clearTyping(conversationId, userId);
        connectionManager.broadcastToRoom(
          conversationId,
          {
            event: 'typing',
            data: { conversationId, userId, isTyping: false },
          },
          userId
        );
      }
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling typing', { error: err.message, userId });
      // Don't send error for typing, just log
    }
  }

  async handleRead(ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const { conversationId, messageId } = validate(readSchema, data) as {
        conversationId: string;
        messageId?: string;
      };

      // Mark as read
      await messageService.markAsRead(conversationId, userId, messageId);

      // Send read receipt to sender if messageId provided
      if (messageId) {
        const message = await messageRepository.findById(messageId);
        
        if (message && message.conversation_id === conversationId && message.sender_id !== userId) {
          connectionManager.sendToUser(message.sender_id, {
            event: 'read_receipt',
            data: {
              messageId,
              conversationId,
              userId,
            },
          });
        }
      }

      logger.debug(`User ${userId} marked conversation ${conversationId} as read`);
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling read', { error: err.message, userId });
      this.sendError(ws, err.message);
    }
  }

  async handlePresence(_ws: WebSocket, userId: string, data: unknown): Promise<void> {
    try {
      const { status } = validate(presenceSchema, data) as {
        status: 'online' | 'away' | 'offline';
      };

      // Update presence in database
      await presenceService.updatePresence(userId, status);

      // Broadcast presence update to all conversations where this user participates
      const conversations = await conversationRepository.findByUserId(userId);
      for (const conv of conversations) {
        // Get all other participants
        const otherParticipants = conv.participants
          .map(p => p.user_id)
          .filter(id => id !== userId);
        
        // Send presence event to each participant
        for (const participantId of otherParticipants) {
          connectionManager.sendToUser(participantId, {
            event: 'presence',
            data: {
              userId,
              status,
            },
          });
        }
      }

      logger.debug(`User ${userId} updated presence to ${status}`);
    } catch (error) {
      const err = error as Error;
      logger.error('Error handling presence', { error: err.message, userId });
      // Don't send error for presence, just log
    }
  }

  private sendError(ws: WebSocket, message: string): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        event: 'error',
        data: { message },
      }));
    }
  }
}

export const wsHandlers = new WSHandlers();
