import { Router, type Router as ExpressRouter } from 'express';
import conversationsRoutes from './conversations.routes.js';
import messagesRoutes from './messages.routes.js';
import authRoutes from './auth.routes.js';

const router: ExpressRouter = Router();

router.use('/auth', authRoutes);
router.use('/conversations', conversationsRoutes);
router.use('/messages', messagesRoutes);

export default router;
