import { PrismaClient, Conversation, Participant, Message, UserPresence } from '@prisma/client';
import { generateToken } from '../src/utils/jwt.util.js';
import { getTestPrisma, setupTestServer } from './setup.js';

export function generateTestToken(userId: string): string {
  return generateToken({ userId });
}

export async function createTestUser(userId: string, status: 'online' | 'away' | 'offline' = 'offline'): Promise<UserPresence> {
  const prisma = getTestPrisma();
  return prisma.userPresence.upsert({
    where: { user_id: userId },
    create: {
      user_id: userId,
      status,
      last_seen_at: new Date(),
    },
    update: {
      status,
      last_seen_at: new Date(),
    },
  });
}

export async function createTestConversation(
  createdBy: string,
  participantIds: string[],
  type: 'direct' | 'group' = 'direct',
  name?: string
): Promise<Conversation & { participants: Participant[] }> {
  const prisma = getTestPrisma();
  
  const conversation = await prisma.conversation.create({
    data: {
      type,
      name: type === 'group' ? (name || `Group ${Date.now()}`) : null,
      created_by: createdBy,
      participants: {
        create: [
          { user_id: createdBy, role: 'owner' },
          ...participantIds.map(userId => ({ user_id: userId, role: 'member' })),
        ],
      },
    },
    include: {
      participants: true,
    },
  });

  return conversation;
}

export async function createTestMessage(
  conversationId: string,
  senderId: string,
  content: string,
  messageType: 'text' | 'image' | 'file' | 'system' = 'text'
): Promise<Message> {
  const prisma = getTestPrisma();
  
  return prisma.message.create({
    data: {
      conversation_id: conversationId,
      sender_id: senderId,
      content,
      message_type: messageType,
    },
  });
}

export async function addParticipantToConversation(
  conversationId: string,
  userId: string
): Promise<Participant> {
  const prisma = getTestPrisma();
  
  return prisma.participant.create({
    data: {
      conversation_id: conversationId,
      user_id: userId,
      role: 'member',
    },
  });
}

export function waitFor(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function waitForWebSocketMessage(ws: any, timeout: number = 5000): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timeout waiting for WebSocket message'));
    }, timeout);

    ws.once('message', (data: Buffer) => {
      clearTimeout(timer);
      try {
        const message = JSON.parse(data.toString());
        resolve(message);
      } catch (error) {
        reject(error);
      }
    });
  });
}

export function waitForWebSocketEvent(ws: any, eventType: string, timeout: number = 5000, matches: (message: any) => boolean = () => true): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout waiting for WebSocket event: ${eventType}`));
    }, timeout);

    const messageHandler = (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        if (message.event === eventType && matches(message)) {
          clearTimeout(timer);
          ws.removeListener('message', messageHandler);
          resolve(message);
        }
      } catch (error) {
        // Ignore parse errors, continue waiting
      }
    };

    ws.on('message', messageHandler);
  });
}
