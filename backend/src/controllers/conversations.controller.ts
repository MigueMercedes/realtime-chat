import { Request, Response } from 'express';
import { conversationService } from '../services/conversation.service.js';
import { messageService } from '../services/message.service.js';
import { presenceService } from '../services/presence.service.js';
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

export class ConversationsController {
  async create(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const data = validate(createConversationSchema, req.body);

      const conversation = await conversationService.createConversation({
        ...data,
        created_by: userId,
      });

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
              last_seen_at: presence?.last_seen_at?.toISOString() || new Date().toISOString(),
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
      const conversation = await conversationService.getConversation(id, userId);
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
      const data = validate(addParticipantSchema, req.body);

      await conversationService.addParticipant(id, data.userId, userId);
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

      await conversationService.removeParticipant(id, targetUserId, userId);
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

  async getMessages(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
      const cursor = req.query.cursor as string | undefined;
      const after = req.query.after ? new Date(req.query.after as string) : undefined;

      const messages = await messageService.getMessages(
        {
          conversationId: id,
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
