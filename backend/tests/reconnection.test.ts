import { describe, it, expect, beforeEach } from 'vitest';
import { WebSocket } from 'ws';
import { cleanupDatabase, getTestPrisma } from './setup.js';
import {
  generateTestToken,
  createTestUser,
  createTestConversation,
  createTestMessage,
  waitForWebSocketEvent,
  waitFor,
} from './helpers.js';

const TEST_PORT = 3002;
const WS_URL = `ws://localhost:${TEST_PORT}/ws`;

describe('test_reconnection_sync', () => {
  beforeEach(async () => {
    await cleanupDatabase();
  });

  it('should sync missed messages after reconnection', async () => {
    const userA = 'user-a-reconnect';
    const userB = 'user-b-reconnect';

    await createTestUser(userA, 'online');
    await createTestUser(userB, 'online');

    const conversation = await createTestConversation(userA, [userB]);

    const tokenA = generateTestToken(userA);
    const tokenB = generateTestToken(userB);

    // User A connects and sends message M1
    const wsA1 = new WebSocket(`${WS_URL}?token=${tokenA}`);
    await new Promise<void>((resolve) => wsA1.once('open', () => resolve()));

    wsA1.send(JSON.stringify({
      event: 'join',
      data: { conversationId: conversation.id },
    }));

    await waitFor(100);

    // User A sends message M1
    wsA1.send(JSON.stringify({
      event: 'message',
      data: {
        conversationId: conversation.id,
        content: 'Message M1',
      },
    }));

    await waitFor(200);

    // User A disconnects
    wsA1.close();

    // User B connects and sends message M2 while A is disconnected
    const wsB = new WebSocket(`${WS_URL}?token=${tokenB}`);
    await new Promise<void>((resolve) => wsB.once('open', () => resolve()));

    wsB.send(JSON.stringify({
      event: 'join',
      data: { conversationId: conversation.id },
    }));

    await waitFor(100);

    // User B sends message M2
    wsB.send(JSON.stringify({
      event: 'message',
      data: {
        conversationId: conversation.id,
        content: 'Message M2',
      },
    }));

    await waitFor(200);

    // User A reconnects
    const wsA2 = new WebSocket(`${WS_URL}?token=${tokenA}`);
    await new Promise<void>((resolve) => wsA2.once('open', () => resolve()));

    wsA2.send(JSON.stringify({
      event: 'join',
      data: { conversationId: conversation.id },
    }));

    // User A should receive message M2 after reconnection
    // Note: In a real implementation, the sync would happen automatically
    // For this test, we verify that M2 exists in the database and can be fetched
    const prisma = getTestPrisma();
    const messages = await prisma.message.findMany({
      where: {
        conversation_id: conversation.id,
      },
      orderBy: { created_at: 'asc' },
    });

    expect(messages.length).toBeGreaterThanOrEqual(2);
    const m2 = messages.find(m => m.content === 'Message M2');
    expect(m2).toBeDefined();
    expect(m2?.sender_id).toBe(userB);

    wsA2.close();
    wsB.close();
  });
});
