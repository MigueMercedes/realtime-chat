import { Message, MessageStatus, User, Conversation, UserStatus } from '../types/chat';
import { API_CONFIG } from '../src/config/api.config';
import { authService } from '../src/services/auth.service';
import { transformConversation, transformMessage } from '../src/utils/dataTransform.util';

interface BackendConversation {
  id: string;
  type: string;
  name?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  participants: Array<{
    id: string;
    conversation_id: string;
    user_id: string;
    role: string;
    joined_at: string;
    last_read_at?: string | null;
    is_muted: boolean;
  }>;
  _presence?: Record<string, string | { status: string; last_seen_at: string }>; // Optional presence map: userId -> status or {status, last_seen_at}
}

interface BackendMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: string;
  reply_to_id?: string | null;
  is_edited: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = authService.getToken();
  if (!token) {
    throw new Error('Not authenticated');
  }

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  });

  if (response.status === 401) {
    authService.logout();
    throw new Error('Authentication expired');
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response;
}

export const chatService = {
  createMessage: (senderId: string, conversationId: string, content: string): Message => ({
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    conversationId,
    senderId,
    content,
    timestamp: new Date().toISOString(),
    status: MessageStatus.SENDING,
  }),

  async getInitialData(): Promise<{ currentUser: User; conversations: Conversation[]; initialMessages: Record<string, Message[]>; initialPresence: Record<string, UserStatus>; initialReadReceipts: Record<string, Set<string>> }> {
    const userId = authService.getUserId();
    if (!userId) {
      throw new Error('Not authenticated');
    }

    // Get current user (simplified for test)
    const currentUser: User = {
      id: userId,
      name: userId.slice(0, 8),
      avatar: null,
      status: UserStatus.ONLINE,
    };

    // Fetch conversations
    const convsResponse = await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations`);
    const backendConvs: BackendConversation[] = await convsResponse.json();

    // Transform conversations and fetch messages for each
    const conversations: Conversation[] = [];
    const initialMessages: Record<string, Message[]> = {};

    for (const backendConv of backendConvs) {
      // Get participant for current user to calculate unread count
      const userParticipant = backendConv.participants.find((p) => p.user_id === userId);
      const lastReadAt = userParticipant?.last_read_at ? new Date(userParticipant.last_read_at) : null;

      // Fetch messages for this conversation
      try {
        const messagesResponse = await fetchWithAuth(
          `${API_CONFIG.baseURL}/api/conversations/${backendConv.id}/messages?limit=50`
        );
        const backendMessages: BackendMessage[] = await messagesResponse.json();

        // Transform messages (include deleted messages)
        const messages = backendMessages
          .map((msg) => {
            try {
              return transformMessage(msg);
            } catch {
              return null;
            }
          })
          .filter((msg): msg is Message => msg !== null);

        initialMessages[backendConv.id] = messages;

        // Get last message
        const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined;

        // Calculate unread count (messages after last_read_at)
        // Messages with timestamp greater than last_read_at are unread
        // Only count messages from others (not our own)
        let unreadCount = 0;
        if (lastReadAt && messages.length > 0) {
          // Count messages that were created after last_read_at
          unreadCount = messages.filter((msg) => {
            if (msg.senderId === userId) return false; // Don't count our own messages
            const msgTime = new Date(msg.timestamp).getTime();
            const readTime = lastReadAt.getTime();
            return msgTime > readTime;
          }).length;
        } else if (!lastReadAt && messages.length > 0) {
          // If never read, count all messages from others
          unreadCount = messages.filter((msg) => msg.senderId !== userId).length;
        }

        // Transform conversation
        const conversation = transformConversation(backendConv, lastMessage, unreadCount);
        conversations.push(conversation);
      } catch (error) {
        // If fetching messages fails, still add conversation without messages
        const conversation = transformConversation(backendConv, undefined, 0);
        conversations.push(conversation);
        initialMessages[backendConv.id] = [];
      }
    }

    // Initialize presence in store from conversations
    const initialPresence: Record<string, UserStatus> = {};
    conversations.forEach(conv => {
      conv.participants.forEach(p => {
        if (p.id !== currentUser.id) {
          initialPresence[p.id] = p.status;
        }
      });
    });

    // Calculate read receipts based on last_read_at of participants
    // A message is "read" by a participant if their last_read_at is after the message timestamp
    const initialReadReceipts: Record<string, Set<string>> = {};
    
    for (const backendConv of backendConvs) {
      const messages = initialMessages[backendConv.id] || [];
      
      for (const message of messages) {
        // Only calculate read receipts for messages sent by current user
        if (message.senderId === userId) {
          const readByUsers = new Set<string>();
          
          // Check each participant's last_read_at
          for (const participant of backendConv.participants) {
            // Skip the sender
            if (participant.user_id === message.senderId) continue;
            
            // If participant has last_read_at and it's after message timestamp, they read it
            if (participant.last_read_at) {
              const lastReadAt = new Date(participant.last_read_at);
              const messageTime = new Date(message.timestamp);
              
              // Participant read the message if their last_read_at is >= message timestamp
              // Use >= to include messages read at the exact same time
              if (lastReadAt.getTime() >= messageTime.getTime()) {
                readByUsers.add(participant.user_id);
              }
            }
          }
          
          // Always create the set, even if empty, to ensure structure is consistent
          if (readByUsers.size > 0) {
            initialReadReceipts[message.id] = readByUsers;
          }
        }
      }
    }

    return { currentUser, conversations, initialMessages, initialPresence, initialReadReceipts };
  },

  async getMessages(conversationId: string, limit: number = 50, cursor?: string, after?: Date): Promise<Message[]> {
    const url = new URL(`${API_CONFIG.baseURL}/api/conversations/${conversationId}/messages`);
    url.searchParams.set('limit', limit.toString());
    if (cursor) {
      url.searchParams.set('cursor', cursor);
    }
    if (after) {
      url.searchParams.set('after', after.toISOString());
    }

    const response = await fetchWithAuth(url.toString());
    const backendMessages: BackendMessage[] = await response.json();

    return backendMessages
      .map((msg) => {
        try {
          return transformMessage(msg);
        } catch {
          return null;
        }
      })
      .filter((msg): msg is Message => msg !== null);
  },

  async createConversation(type: 'direct' | 'group', participantIds: string[], name?: string): Promise<Conversation> {
    const response = await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations`, {
      method: 'POST',
      body: JSON.stringify({ type, participantIds, name }),
    });

    const backendConv: BackendConversation = await response.json();
    return transformConversation(backendConv);
  },

  async updateMessage(messageId: string, content: string): Promise<Message> {
    const response = await fetchWithAuth(`${API_CONFIG.baseURL}/api/messages/${messageId}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    });

    const backendMsg: BackendMessage = await response.json();
    return transformMessage(backendMsg);
  },

  async deleteMessage(messageId: string): Promise<void> {
    await fetchWithAuth(`${API_CONFIG.baseURL}/api/messages/${messageId}`, {
      method: 'DELETE',
    });
  },

  async getConversationById(conversationId: string): Promise<Conversation> {
    const userId = authService.getUserId();
    if (!userId) {
      throw new Error('Not authenticated');
    }

    const response = await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations/${conversationId}`);
    const backendConv: BackendConversation = await response.json();
    
    // Get participant for current user to calculate unread count
    const userParticipant = backendConv.participants.find((p) => p.user_id === userId);
    const lastReadAt = userParticipant?.last_read_at ? new Date(userParticipant.last_read_at) : null;

    // Fetch messages to calculate unread count
    try {
      const messagesResponse = await fetchWithAuth(
        `${API_CONFIG.baseURL}/api/conversations/${conversationId}/messages?limit=50`
      );
      const backendMessages: BackendMessage[] = await messagesResponse.json();
      const messages = backendMessages
        .map((msg) => {
          try {
            return transformMessage(msg);
          } catch {
            return null;
          }
        })
        .filter((msg): msg is Message => msg !== null);

      // Calculate unread count
      let unreadCount = 0;
      if (lastReadAt && messages.length > 0) {
        unreadCount = messages.filter((msg) => {
          if (msg.senderId === userId) return false; // Don't count our own messages
          const msgTime = new Date(msg.timestamp).getTime();
          const readTime = lastReadAt.getTime();
          return msgTime > readTime;
        }).length;
      } else if (!lastReadAt && messages.length > 0) {
        // If never read, count all messages from others
        unreadCount = messages.filter((msg) => msg.senderId !== userId).length;
      }

      const lastMessage = messages.length > 0 ? messages[messages.length - 1] : undefined;
      return transformConversation(backendConv, lastMessage, unreadCount);
    } catch (error) {
      // If fetching messages fails, return conversation without unread count
      return transformConversation(backendConv, undefined, 0);
    }
  },

  async addParticipant(conversationId: string, userId: string): Promise<void> {
    await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations/${conversationId}/participants`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  async removeParticipant(conversationId: string, userId: string): Promise<void> {
    await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations/${conversationId}/participants/${userId}`, {
      method: 'DELETE',
    });
  },

  async updateConversation(conversationId: string, name: string): Promise<void> {
    await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations/${conversationId}`, {
      method: 'PUT',
      body: JSON.stringify({ name }),
    });
  },

  async deleteConversation(conversationId: string): Promise<void> {
    await fetchWithAuth(`${API_CONFIG.baseURL}/api/conversations/${conversationId}`, {
      method: 'DELETE',
    });
  },
};
