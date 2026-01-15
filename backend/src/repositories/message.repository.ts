import { PrismaClient, Message } from '@prisma/client';

const prisma = new PrismaClient();

export interface MessageFilters {
  conversationId: string;
  limit?: number;
  cursor?: string; // Message ID for pagination
  before?: boolean; // If true, get messages before cursor
  after?: Date; // Get messages after this timestamp (for sync)
}

export class MessageRepository {
  async create(data: {
    conversation_id: string;
    sender_id: string;
    content: string;
    message_type?: string;
    reply_to_id?: string;
  }): Promise<Message> {
    return prisma.message.create({
      data: {
        conversation_id: data.conversation_id,
        sender_id: data.sender_id,
        content: data.content,
        message_type: data.message_type || 'text',
        reply_to_id: data.reply_to_id,
      },
    });
  }

  async findById(id: string): Promise<Message | null> {
    return prisma.message.findUnique({
      where: { id },
    });
  }

  async findByConversationId(filters: MessageFilters): Promise<Message[]> {
    const { conversationId, limit = 50, cursor, before = true, after } = filters;

    const where: any = {
      conversation_id: conversationId,
      is_deleted: false,
    };

    // Priority: after timestamp (for sync) > cursor (for pagination)
    if (after) {
      where.created_at = { gt: after };
    } else if (cursor) {
      const cursorMessage = await prisma.message.findUnique({
        where: { id: cursor },
      });

      if (cursorMessage) {
        if (before) {
          where.created_at = { lt: cursorMessage.created_at };
        } else {
          where.created_at = { gt: cursorMessage.created_at };
        }
      }
    }

    return prisma.message.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: limit,
    });
  }

  async update(id: string, data: { content?: string; is_edited?: boolean }): Promise<Message> {
    return prisma.message.update({
      where: { id },
      data: {
        ...data,
        is_edited: data.content ? true : data.is_edited,
      },
    });
  }

  async softDelete(id: string): Promise<Message> {
    return prisma.message.update({
      where: { id },
      data: { is_deleted: true },
    });
  }

  async getLastMessage(conversationId: string): Promise<Message | null> {
    const messages = await prisma.message.findMany({
      where: {
        conversation_id: conversationId,
        is_deleted: false,
      },
      orderBy: { created_at: 'desc' },
      take: 1,
    });

    return messages[0] || null;
  }

  async countByConversationId(conversationId: string): Promise<number> {
    return prisma.message.count({
      where: {
        conversation_id: conversationId,
        is_deleted: false,
      },
    });
  }
}

export const messageRepository = new MessageRepository();
