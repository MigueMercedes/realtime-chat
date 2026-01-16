import { Router, type Router as ExpressRouter } from 'express';
import { conversationsController } from '../controllers/conversations.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router: ExpressRouter = Router();

router.post('/', authMiddleware, (req, res) => conversationsController.create(req, res));
router.get('/', authMiddleware, (req, res) => conversationsController.list(req, res));
router.get('/:id', authMiddleware, (req, res) => conversationsController.getById(req, res));
router.put('/:id', authMiddleware, (req, res) => conversationsController.update(req, res));
router.delete('/:id', authMiddleware, (req, res) => conversationsController.delete(req, res));
router.post('/:id/participants', authMiddleware, (req, res) => conversationsController.addParticipant(req, res));
router.delete('/:id/participants/:userId', authMiddleware, (req, res) => conversationsController.removeParticipant(req, res));
router.get('/:id/messages', authMiddleware, (req, res) => conversationsController.getMessages(req, res));

export default router;
