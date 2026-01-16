import { Request, Response } from 'express';
import { conversationService } from '../services/conversation.service.js';
import { messageService } from '../services/message.service.js';
import { presenceService } from '../services/presence.service.js';
import { connectionManager } from '../websocket/connectionManager.js';
import { z } from 'zod';
import { validate } from '../utils/validation.util.js';

const createConversationSchema = z.object({
  type: z.enum(['direct', 'group']),
  name: z.string().optional(),
  participantIds: z.array(z.string()).min(1),
});

const addParticipantSchema = z.object({
  userId: z.string(),
});

const updateConversationSchema = z.object({
  name: z.string().min(1).optional(),
});

export class ConversationsController {
  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const data = validate(createConversationSchema, req.body);

      const conversation = await conversationService.createConversation({
        ...data,
        created_by: userId,
      });

      // Notify all participants (except creator) about the new conversation
      const participantIds = conversation.participants.map(p => p.user_id);
      for (const participantId of participantIds) {
        if (participantId !== userId) {
          connectionManager.sendToUser(participantId, {
            event: 'conversation_created',
            data: {
              id: conversation.id,
              type: conversation.type,
              name: conversation.name,
              created_by: conversation.created_by,
              created_at: conversation.created_at.toISOString(),
              updated_at: conversation.updated_at.toISOString(),
              participants: conversation.participants.map(p => ({
                id: p.id,
                conversation_id: p.conversation_id,
                user_id: p.user_id,
                role: p.role,
                joined_at: p.joined_at.toISOString(),
                last_read_at: p.last_read_at?.toISOString() || null,
                is_muted: p.is_muted,
              })),
            },
          });
        }
      }

      res.status(201).json(conversation);
    } catch (error) {
      const err = error as Error;
      res.status(400).json({ error: err.message });
    }
  }

  async list(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const conversations = await conversationService.getUserConversations(userId);
      
      // Get all unique participant IDs from all conversations
      const allParticipantIds = new Set<string>();
      conversations.forEach(conv => {
        conv.participants.forEach(p => allParticipantIds.add(p.user_id));
      });
      
      // Get presence for all participants
      const presences = await presenceService.getPresencesForUsers(Array.from(allParticipantIds));
      
      // Attach presence metadata to response (including last_seen_at)
      const conversationsWithPresence = conversations.map(conv => ({
        ...conv,
        _presence: Object.fromEntries(
          conv.participants.map(p => {
            const presence = presences.get(p.user_id);
            return [p.user_id, {
              status: presence?.status || 'offline',
              last_seen_at: presence?.last_seen_at?.toISOString() || null,
            }];
          })
        )
      }));
      
      res.json(conversationsWithPresence);
    } catch (error) {
      const err = error as Error;
      res.status(500).json({ error: err.message });
    }
  }

  async getById(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;
      const conversation = await conversationService.getConversation(conversationId, userId);
      res.json(conversation);
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('not found') || err.message.includes('Permission denied')) {
        res.status(404).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }

  async addParticipant(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;
      const data = validate(addParticipantSchema, req.body);

      await conversationService.addParticipant(conversationId, data.userId, userId);
      
      // Get the updated conversation to notify the new participant
      const conversation = await conversationService.getConversation(conversationId, userId);
      
      // Notify the newly added participant about the conversation
      connectionManager.sendToUser(data.userId, {
        event: 'conversation_created',
        data: {
          id: conversation.id,
          type: conversation.type,
          name: conversation.name,
          created_by: conversation.created_by,
          created_at: conversation.created_at.toISOString(),
          updated_at: conversation.updated_at.toISOString(),
          participants: conversation.participants.map(p => ({
            id: p.id,
            conversation_id: p.conversation_id,
            user_id: p.user_id,
            role: p.role,
            joined_at: p.joined_at.toISOString(),
            last_read_at: p.last_read_at?.toISOString() || null,
            is_muted: p.is_muted,
          })),
        },
      });
      
      // Notify existing participants about the new participant joining
      const existingParticipantIds = conversation.participants
        .map(p => p.user_id)
        .filter(pid => pid !== data.userId && pid !== userId);
      
      for (const participantId of existingParticipantIds) {
        connectionManager.sendToUser(participantId, {
          event: 'participant_added',
          data: {
            conversationId: conversationId,
            userId: data.userId,
            conversation: {
              id: conversation.id,
              type: conversation.type,
              name: conversation.name,
              participants: conversation.participants.map(p => ({
                id: p.id,
                conversation_id: p.conversation_id,
                user_id: p.user_id,
                role: p.role,
                joined_at: p.joined_at.toISOString(),
                last_read_at: p.last_read_at?.toISOString() || null,
                is_muted: p.is_muted,
              })),
            },
          },
        });
      }
      
      res.status(204).send();
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('Permission denied') || err.message.includes('already')) {
        res.status(400).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }

  async removeParticipant(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id, userId: targetUserId } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;
      const targetUserIdStr = Array.isArray(targetUserId) ? targetUserId[0] : targetUserId;

      // Get conversation before removing to notify participants
      const conversation = await conversationService.getConversation(conversationId, userId);
      const allParticipantIds = conversation.participants.map(p => p.user_id);

      await conversationService.removeParticipant(conversationId, targetUserIdStr, userId);

      // Notify the removed participant
      connectionManager.sendToUser(targetUserIdStr, {
        event: 'participant_removed',
        data: {
          conversationId: conversationId,
          userId: targetUserIdStr,
        },
      });

      // Notify remaining participants
      const remainingParticipantIds = allParticipantIds.filter(pid => pid !== targetUserIdStr);
      for (const participantId of remainingParticipantIds) {
        connectionManager.sendToUser(participantId, {
          event: 'participant_removed',
          data: {
            conversationId: conversationId,
            userId: targetUserIdStr,
          },
        });
      }

      res.status(204).send();
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('Permission denied') || err.message.includes('not a participant')) {
        res.status(400).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }

  async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;
      const data = validate(updateConversationSchema, req.body);

      await conversationService.updateConversation(conversationId, userId, data);

      // Get updated conversation to notify participants
      const conversation = await conversationService.getConversation(conversationId, userId);

      // Notify all participants about the update
      const participantIds = conversation.participants.map(p => p.user_id);
      for (const participantId of participantIds) {
        connectionManager.sendToUser(participantId, {
          event: 'conversation_updated',
          data: {
            id: conversation.id,
            type: conversation.type,
            name: conversation.name,
            updated_at: conversation.updated_at.toISOString(),
          },
        });
      }

      res.status(200).json(conversation);
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('Permission denied') || err.message.includes('not found')) {
        res.status(404).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }

  async delete(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;

      // Get conversation before deleting to notify participants
      const conversation = await conversationService.getConversation(conversationId, userId);
      const participantIds = conversation.participants.map(p => p.user_id);

      await conversationService.deleteConversation(conversationId, userId);

      // Notify all participants that the conversation was deleted
      for (const participantId of participantIds) {
        connectionManager.sendToUser(participantId, {
          event: 'conversation_deleted',
          data: {
            conversationId: conversationId,
          },
        });
      }

      res.status(204).send();
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('Permission denied') || err.message.includes('not found')) {
        res.status(404).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }

  async getMessages(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const conversationId = Array.isArray(id) ? id[0] : id;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const cursor = req.query.cursor as string | undefined;
      const after = req.query.after ? new Date(req.query.after as string) : undefined;

      const messages = await messageService.getMessages(
        {
          conversationId: conversationId,
          limit,
          cursor,
          before: !after, // If after is provided, before should be false
          after,
        },
        userId
      );

      res.json(messages.reverse()); // Return in chronological order
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('Permission denied')) {
        res.status(403).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }
}

export const conversationsController = new ConversationsController();
