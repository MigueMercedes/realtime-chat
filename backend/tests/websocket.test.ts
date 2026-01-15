import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import { setupTestServer, teardownTestServer, cleanupDatabase, getTestPrisma } from './setup.js';
import {
  generateTestToken,
  createTestUser,
  createTestConversation,
  waitForWebSocketEvent,
  waitFor,
} from './helpers.js';

const TEST_PORT = 3002;
const WS_URL = `ws://localhost:${TEST_PORT}/ws`;

describe('WebSocket Tests', () => {
  beforeEach(async () => {
    await cleanupDatabase();
  });

  describe('test_message_broadcast', () => {
    it('should broadcast message from user A to user B', async () => {
      const userA = 'user-a';
      const userB = 'user-b';

      // Create test users
      await createTestUser(userA, 'online');
      await createTestUser(userB, 'online');

      // Create conversation with both users
      const conversation = await createTestConversation(userA, [userB]);

      // Generate tokens
      const tokenA = generateTestToken(userA);
      const tokenB = generateTestToken(userB);

      // Connect both users
      const wsA = new WebSocket(`${WS_URL}?token=${tokenA}`);
      const wsB = new WebSocket(`${WS_URL}?token=${tokenB}`);

      await Promise.all([
        new Promise<void>((resolve) => wsA.once('open', () => resolve())),
        new Promise<void>((resolve) => wsB.once('open', () => resolve())),
      ]);

      // Both users join the conversation
      wsA.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      wsB.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      // Wait a bit for joins to complete
      await waitFor(100);

      // User A sends a message
      const messageContent = 'Hello from user A!';
      wsA.send(JSON.stringify({
        event: 'message',
        data: {
          conversationId: conversation.id,
          content: messageContent,
        },
      }));

      // User B should receive the message
      const receivedMessage = await waitForWebSocketEvent(wsB, 'message', 5000);

      expect(receivedMessage.event).toBe('message');
      expect(receivedMessage.data.content).toBe(messageContent);
      expect(receivedMessage.data.senderId).toBe(userA);
      expect(receivedMessage.data.conversationId).toBe(conversation.id);

      wsA.close();
      wsB.close();
    });
  });

  describe('test_typing_indicator', () => {
    it('should show typing indicator from user A to user B', async () => {
      const userA = 'user-a-typing';
      const userB = 'user-b-typing';

      await createTestUser(userA, 'online');
      await createTestUser(userB, 'online');

      const conversation = await createTestConversation(userA, [userB]);

      const tokenA = generateTestToken(userA);
      const tokenB = generateTestToken(userB);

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

      await waitFor(100);

      // User A sends typing event
      wsA.send(JSON.stringify({
        event: 'typing',
        data: {
          conversationId: conversation.id,
          isTyping: true,
        },
      }));

      // User B should receive typing event
      const typingEvent = await waitForWebSocketEvent(wsB, 'typing', 5000);

      expect(typingEvent.event).toBe('typing');
      expect(typingEvent.data.conversationId).toBe(conversation.id);
      expect(typingEvent.data.userId).toBe(userA);
      expect(typingEvent.data.isTyping).toBe(true);

      wsA.close();
      wsB.close();
    });
  });

  describe('test_multi_device', () => {
    it('should receive message on both devices when user is connected on 2 devices', async () => {
      const userA = 'user-a-multi';
      const userB = 'user-b-multi';

      await createTestUser(userA, 'online');
      await createTestUser(userB, 'online');

      const conversation = await createTestConversation(userA, [userB]);

      const tokenA = generateTestToken(userA);
      const tokenB = generateTestToken(userB);

      // User A connects on device 1
      const wsA1 = new WebSocket(`${WS_URL}?token=${tokenA}`);
      // User A connects on device 2
      const wsA2 = new WebSocket(`${WS_URL}?token=${tokenA}`);
      // User B connects
      const wsB = new WebSocket(`${WS_URL}?token=${tokenB}`);

      await Promise.all([
        new Promise<void>((resolve) => wsA1.once('open', () => resolve())),
        new Promise<void>((resolve) => wsA2.once('open', () => resolve())),
        new Promise<void>((resolve) => wsB.once('open', () => resolve())),
      ]);

      // All join conversation
      wsA1.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      wsA2.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      wsB.send(JSON.stringify({
        event: 'join',
        data: { conversationId: conversation.id },
      }));

      await waitFor(100);

      // User B sends a message
      const messageContent = 'Message to multi-device user';
      wsB.send(JSON.stringify({
        event: 'message',
        data: {
          conversationId: conversation.id,
          content: messageContent,
        },
      }));

      // Both devices of user A should receive the message
      const [messageA1, messageA2] = await Promise.all([
        waitForWebSocketEvent(wsA1, 'message', 5000),
        waitForWebSocketEvent(wsA2, 'message', 5000),
      ]);

      expect(messageA1.event).toBe('message');
      expect(messageA1.data.content).toBe(messageContent);
      expect(messageA1.data.senderId).toBe(userB);

      expect(messageA2.event).toBe('message');
      expect(messageA2.data.content).toBe(messageContent);
      expect(messageA2.data.senderId).toBe(userB);

      wsA1.close();
      wsA2.close();
      wsB.close();
    });
  });
});
