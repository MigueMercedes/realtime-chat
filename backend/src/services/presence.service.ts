import { presenceRepository } from '../repositories/presence.repository.js';
import { logger } from '../utils/logger.util.js';

export class PresenceService {
  async updatePresence(userId: string, status: 'online' | 'away' | 'offline', device?: string): Promise<void> {
    try {
      await presenceRepository.createOrUpdate({
        user_id: userId,
        status,
        current_device: device,
      });
      logger.debug(`Presence updated for user ${userId}`, { status, device });
    } catch (error) {
      logger.error('Failed to update presence', error);
      throw error;
    }
  }

  async setOnline(userId: string, device?: string): Promise<void> {
    await this.updatePresence(userId, 'online', device);
  }

  async setAway(userId: string): Promise<void> {
    await this.updatePresence(userId, 'away');
  }

  async setOffline(userId: string): Promise<void> {
    await this.updatePresence(userId, 'offline');
  }

  async getPresence(userId: string): Promise<{ status: string; last_seen_at: Date } | null> {
    const presence = await presenceRepository.findByUserId(userId);
    if (!presence) return null;

    return {
      status: presence.status,
      last_seen_at: presence.last_seen_at,
    };
  }

  async getPresencesForUsers(userIds: string[]): Promise<Map<string, { status: string; last_seen_at: Date }>> {
    const presences = await presenceRepository.findByUserIds(userIds);
    const map = new Map();

    for (const presence of presences) {
      map.set(presence.user_id, {
        status: presence.status,
        last_seen_at: presence.last_seen_at,
      });
    }

    // Set default offline for users without presence
    for (const userId of userIds) {
      if (!map.has(userId)) {
        map.set(userId, {
          status: 'offline',
          last_seen_at: new Date(),
        });
      }
    }

    return map;
  }
}

export const presenceService = new PresenceService();
