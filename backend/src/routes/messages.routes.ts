import { Router } from 'express';
import { messagesController } from '../controllers/messages.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

router.put('/:id', authMiddleware, (req, res) => messagesController.update(req, res));
router.delete('/:id', authMiddleware, (req, res) => messagesController.delete(req, res));

export default router;
