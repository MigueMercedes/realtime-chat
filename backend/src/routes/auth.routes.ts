import { Router, type Router as ExpressRouter } from 'express';
import { generateToken } from '../utils/jwt.util.js';

const router: ExpressRouter = Router();

// Simple demo login endpoint
// In production, this would validate credentials
router.post('/login', (req, res) => {
  try {
    const { userId } = req.body;

    if (!userId || typeof userId !== 'string') {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    // Generate token with userId
    const token = generateToken({ userId });

    res.json({ token, userId });
  } catch (error) {
    const err = error as Error;
    res.status(500).json({ error: err.message });
  }
});

export default router;

