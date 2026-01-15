import { PrismaClient, UserPresence } from '@prisma/client';

const prisma = new PrismaClient();

export class PresenceRepository {
  async createOrUpdate(data: {
    user_id: string;
    status: string;
    current_device?: string;
  }): Promise<UserPresence> {
    const updateData: any = {
      status: data.status,
      current_device: data.current_device,
    };

    // Only update last_seen_at when going offline
    // When going online, keep the existing last_seen_at
    if (data.status === 'offline') {
      updateData.last_seen_at = new Date();
    }

    return prisma.userPresence.upsert({
      where: { user_id: data.user_id },
      update: updateData,
      create: {
        user_id: data.user_id,
        status: data.status,
        last_seen_at: data.status === 'offline' ? new Date() : new Date(),
        current_device: data.current_device,
      },
    });
  }

  async findByUserId(userId: string): Promise<UserPresence | null> {
    return prisma.userPresence.findUnique({
      where: { user_id: userId },
    });
  }

  async findByUserIds(userIds: string[]): Promise<UserPresence[]> {
    return prisma.userPresence.findMany({
      where: {
        user_id: { in: userIds },
      },
    });
  }

  async updateStatus(userId: string, status: string): Promise<UserPresence> {
    const updateData: any = {
      status,
    };

    // Only update last_seen_at when going offline
    if (status === 'offline') {
      updateData.last_seen_at = new Date();
    }

    return prisma.userPresence.update({
      where: { user_id: userId },
      data: updateData,
    });
  }

  async updateLastSeen(userId: string): Promise<UserPresence> {
    return prisma.userPresence.update({
      where: { user_id: userId },
      data: {
        last_seen_at: new Date(),
        status: 'offline',
      },
    });
  }
}

export const presenceRepository = new PresenceRepository();
