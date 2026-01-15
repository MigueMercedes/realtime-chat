import { PrismaClient, Conversation, Participant } from '@prisma/client';

const prisma = new PrismaClient();

export interface ConversationWithParticipants extends Conversation {
  participants: Participant[];
}

export class ConversationRepository {
  async create(data: {
    type: string;
    name?: string;
    created_by: string;
    participantIds: string[];
  }): Promise<ConversationWithParticipants> {
    return prisma.conversation.create({
      data: {
        type: data.type,
        name: data.name,
        created_by: data.created_by,
        participants: {
          create: data.participantIds.map((userId, index) => ({
            user_id: userId,
            role: index === 0 && userId === data.created_by ? 'owner' : 'member',
          })),
        },
      },
      include: {
        participants: true,
      },
    });
  }

  async findById(id: string): Promise<ConversationWithParticipants | null> {
    return prisma.conversation.findUnique({
      where: { id },
      include: {
        participants: true,
      },
    });
  }

  async findByUserId(userId: string): Promise<ConversationWithParticipants[]> {
    return prisma.conversation.findMany({
      where: {
        participants: {
          some: {
            user_id: userId,
          },
        },
      },
      include: {
        participants: true,
      },
      orderBy: {
        updated_at: 'desc',
      },
    });
  }

  async update(id: string, data: { name?: string }): Promise<Conversation> {
    return prisma.conversation.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await prisma.conversation.delete({
      where: { id },
    });
  }
}

export const conversationRepository = new ConversationRepository();
