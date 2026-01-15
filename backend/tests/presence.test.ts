import { describe, it, expect, beforeEach } from 'vitest';
import { WebSocket } from 'ws';
import { cleanupDatabase } from './setup.js';
import {
  generateTestToken,
  createTestUser,
  createTestConversation,
  waitForWebSocketEvent,
  waitFor,
} from './helpers.js';

const TEST_PORT = 3002;
const WS_URL = `ws://localhost:${TEST_PORT}/ws`;

describe('Presence Tests', () => {
  beforeEach(async () => {
    await cleanupDatabase();
  });

  describe('test_presence_on_disconnect', () => {
    it('should show user as offline after connection closes', async () => {
      const userA = 'user-a-presence';
      const userB = 'user-b-presence';

      await createTestUser(userA, 'online');
      await createTestUser(userB, 'online');

      const conversation = await createTestConversation(userA, [userB]);

      const tokenA = generateTestToken(userA);
      const tokenB = generateTestToken(userB);

      // Both users connect
      const wsA = new WebSocket(`${WS_URL}?token=${tokenA}`);
      const wsB = new WebSocket(`${WS_URL}?token=${tokenB}`);

      await Promise.all([
        new Promise<void>((resolve) => wsA.once('open', () => resolve())),
        new Promise<void>((resolve) => wsB.once('open', () => resolve())),
      ]);

      // Both join conversation
      wsA.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      wsB.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      await waitFor(200);

      // User B should see user A as online (presence broadcast on connect)
      // Wait a bit to ensure presence events are processed
      await waitFor(300);

      // User A disconnects
      wsA.close();

      // User B should receive presence event with status 'offline' for user A
      const presenceEvent = await waitForWebSocketEvent(wsB, 'presence', 5000);

      expect(presenceEvent.event).toBe('presence');
      expect(presenceEvent.data.userId).toBe(userA);
      expect(presenceEvent.data.status).toBe('offline');

      wsB.close();
    });
  });
});
