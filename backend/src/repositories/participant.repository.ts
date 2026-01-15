import { PrismaClient, Participant } from '@prisma/client';

const prisma = new PrismaClient();

export class ParticipantRepository {
  async create(data: {
    conversation_id: string;
    user_id: string;
    role?: string;
  }): Promise<Participant> {
    return prisma.participant.create({
      data: {
        conversation_id: data.conversation_id,
        user_id: data.user_id,
        role: data.role || 'member',
      },
    });
  }

  async findByConversationId(conversationId: string): Promise<Participant[]> {
    return prisma.participant.findMany({
      where: { conversation_id: conversationId },
      orderBy: { joined_at: 'asc' },
    });
  }

  async findByUserIdAndConversationId(
    userId: string,
    conversationId: string
  ): Promise<Participant | null> {
    return prisma.participant.findUnique({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: userId,
        },
      },
    });
  }

  async updateLastRead(
    conversationId: string,
    userId: string
  ): Promise<Participant> {
    return prisma.participant.update({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: userId,
        },
      },
      data: {
        last_read_at: new Date(),
      },
    });
  }

  async delete(conversationId: string, userId: string): Promise<void> {
    await prisma.participant.delete({
      where: {
        conversation_id_user_id: {
          conversation_id: conversationId,
          user_id: userId,
        },
      },
    });
  }

  async isParticipant(conversationId: string, userId: string): Promise<boolean> {
    const participant = await this.findByUserIdAndConversationId(userId, conversationId);
    return participant !== null;
  }
}

export const participantRepository = new ParticipantRepository();
