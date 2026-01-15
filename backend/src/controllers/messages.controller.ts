import { Request, Response } from 'express';
import { messageService } from '../services/message.service.js';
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
      const data = validate(updateMessageSchema, req.body);

      const message = await messageService.updateMessage(id, userId, data.content);
      res.json(message);
    } catch (error) {
      const err = error as Error;
      if (err.message.includes('not found') || err.message.includes('Permission denied')) {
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

      await messageService.deleteMessage(id, userId);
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
