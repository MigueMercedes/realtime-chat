import { Router } from 'express';
import conversationsRoutes from './conversations.routes.js';
import messagesRoutes from './messages.routes.js';

const router = Router();

router.use('/conversations', conversationsRoutes);
router.use('/messages', messagesRoutes);

export default router;
