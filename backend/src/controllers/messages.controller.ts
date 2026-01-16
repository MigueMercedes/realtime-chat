import { Request, Response } from 'express';
import { messageService } from '../services/message.service.js';
import { connectionManager } from '../websocket/connectionManager.js';
import { z } from 'zod';
import { validate } from '../utils/validation.util.js';

const updateMessageSchema = z.object({
  content: z.string().min(1),
});

export class MessagesController {
  async update(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.userId!;
      const { id } = req.params;
      const messageId = Array.isArray(id) ? id[0] : id;
      const data = validate(updateMessageSchema, req.body);

      const message = await messageService.updateMessage(messageId, userId, data.content);
      
      // Broadcast message_edited event via WebSocket
      connectionManager.broadcastToRoom(
        message.conversation_id,
        {
          event: 'message_edited',
          data: {
            messageId: message.id,
            conversationId: message.conversation_id,
            content: message.content,
            editedAt: message.updated_at.toISOString(),
          },
        }
      );

      res.json(message);
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('not found') || err.message.includes('Permission denied') || err.message.includes('cannot be edited')) {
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
      const messageId = Array.isArray(id) ? id[0] : id;

      const message = await messageService.deleteMessage(messageId, userId);
      
      // Broadcast message_deleted event via WebSocket
      connectionManager.broadcastToRoom(
        message.conversation_id,
        {
          event: 'message_deleted',
          data: {
            messageId: message.id,
            conversationId: message.conversation_id,
          },
        }
      );

      res.status(204).send();
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('not found') || err.message.includes('Permission denied')) {
        res.status(404).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  }
}

export const messagesController = new MessagesController();
