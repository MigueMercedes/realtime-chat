import { logger } from '../utils/logger.util.js';

interface TypingState {
  conversationId: string;
  userId: string;
  timeoutId: NodeJS.Timeout;
}

class TypingService {
  private typingStates: Map<string, TypingState> = new Map();
  private readonly TYPING_TIMEOUT = 3000; // 3 seconds

  setTyping(conversationId: string, userId: string, callback: () => void): void {
    const key = `${conversationId}:${userId}`;

    // Clear existing timeout
    const existing = this.typingStates.get(key);
    if (existing) {
      clearTimeout(existing.timeoutId);
    }

    // Set new timeout
    const timeoutId = setTimeout(() => {
      this.clearTyping(conversationId, userId);
    }, this.TYPING_TIMEOUT);

    this.typingStates.set(key, {
      conversationId,
      userId,
      timeoutId,
    });

    // Notify immediately
    callback();
  }

  clearTyping(conversationId: string, userId: string): void {
    const key = `${conversationId}:${userId}`;
    const state = this.typingStates.get(key);

    if (state) {
      clearTimeout(state.timeoutId);
      this.typingStates.delete(key);
    }
  }

  isTyping(conversationId: string, userId: string): boolean {
    const key = `${conversationId}:${userId}`;
    return this.typingStates.has(key);
  }

  getTypingUsers(conversationId: string): string[] {
    const users: string[] = [];
    for (const [key, state] of this.typingStates.entries()) {
      if (state.conversationId === conversationId) {
        users.push(state.userId);
      }
    }
    return users;
  }

  cleanup(): void {
    for (const state of this.typingStates.values()) {
      clearTimeout(state.timeoutId);
    }
    this.typingStates.clear();
  }
}

export const typingService = new TypingService();
