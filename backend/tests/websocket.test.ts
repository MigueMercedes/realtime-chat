import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { WebSocket } from 'ws';
import { generateToken } from '../src/utils/jwt.util.js';

const WS_URL = 'ws://localhost:3001/ws';
const API_URL = 'http://localhost:3001';

describe('WebSocket Connection', () => {
  it('should reject connection without token', async () => {
    return new Promise<void>((resolve) => {
      const ws = new WebSocket(WS_URL);
      
      ws.on('error', (error: Error) => {
        expect(error.message).toContain('ECONNREFUSED');
        resolve();
      });

      ws.on('close', (code) => {
        expect(code).toBe(1008);
        resolve();
      });
    });
  });

  it('should connect with valid token', async () => {
    const token = generateToken({ userId: 'test-user-1' });
    const ws = new WebSocket(`${WS_URL}?token=${token}`);

    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Connection timeout'));
      }, 5000);

      ws.on('open', () => {
        clearTimeout(timeout);
        ws.close();
        resolve();
      });

      ws.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  });
});

describe('WebSocket Events', () => {
  let token1: string;
  let token2: string;

  beforeAll(() => {
    token1 = generateToken({ userId: 'test-user-1' });
    token2 = generateToken({ userId: 'test-user-2' });
  });

  it('should handle join event', async () => {
    const ws = new WebSocket(`${WS_URL}?token=${token1}`);
    
    return new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        ws.close();
        reject(new Error('Timeout'));
      }, 5000);

      ws.on('open', () => {
        ws.send(JSON.stringify({
          event: 'join',
          data: { conversationId: 'test-conv-1' },
        }));
        
        // Wait for any response
        setTimeout(() => {
          clearTimeout(timeout);
          ws.close();
          resolve();
        }, 1000);
      });

      ws.on('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
  });
});
