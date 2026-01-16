import { Request, Response, NextFunction } from 'express';
import { verifyToken, extractTokenFromHeader } from '../utils/jwt.util.js';
import { logger } from '../utils/logger.util.js';

// Extend Express Request to include user
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    const token = extractTokenFromHeader(req.headers.authorization) || 
                  (req.query.token as string) || 
                  null;

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const payload = verifyToken(token);
    req.userId = payload.userId;
    next();
  } catch (error) {
    logger.warn('Authentication failed', { error, path: req.path });
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Optional auth middleware for endpoints that work with or without auth
export function optionalAuthMiddleware(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractTokenFromHeader(req.headers.authorization) || 
                  (req.query.token as string) || 
                  null;

    if (token) {
      const payload = verifyToken(token);
      req.userId = payload.userId;
    }
    next();
  } catch (error) {
    // Continue without auth if token is invalid
    next();
  }
}
