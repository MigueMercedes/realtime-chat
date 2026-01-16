
import { create } from 'zustand';
import { User, Conversation, Message, UserStatus, MessageStatus } from '../types/chat';

interface ChatState {
  currentUser: User | null;
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>; // Map of conversationId -> Message[]
  presence: Record<string, UserStatus>; // Map of userId -> UserStatus
  typingUsers: Record<string, Set<string>>; // Map of conversationId -> Set of userIds typing
  readReceipts: Record<string, Set<string>>; // Map of messageId -> Set of userIds who read it
  
  // Actions
  setCurrentUser: (user: User) => void;
  setConversations: (convs: Conversation[]) => void;
  setActiveConversation: (id: string | null) => void;
  addMessage: (msg: Message, conversationId: string) => void;
  updateMessageStatus: (messageId: string, conversationId: string, status: MessageStatus) => void;
  deleteMessage: (messageId: string, conversationId: string) => void;
  editMessage: (messageId: string, conversationId: string, newContent: string) => void;
  updatePresence: (userId: string, status: UserStatus) => void;
  setTyping: (conversationId: string, userId: string, isTyping: boolean) => void;
  incrementUnread: (conversationId: string) => void;
  clearUnread: (conversationId: string) => void;
  recalculateUnreadCount: (conversationId: string, lastReadAt: Date | null) => void;
  addConversation: (conversation: Conversation) => void;
  prependMessages: (conversationId: string, newMessages: Message[]) => void;
  addReadReceipt: (messageId: string, userId: string) => void;
  initializeReadReceipts: (readReceipts: Record<string, Set<string>>) => void;
  removeParticipantFromConversation: (conversationId: string, userId: string) => void;
  updateConversationName: (conversationId: string, name: string) => void;
  removeConversation: (conversationId: string) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  currentUser: null,
  conversations: [],
  activeConversationId: null,
  messages: {},
  presence: {},
  typingUsers: {},
  readReceipts: {},

  setCurrentUser: (user) => set({ currentUser: user }),
  
  setConversations: (conversations) => set({ conversations }),
  
  setActiveConversation: (id) => set((state) => {
    if (id) {
        // Don't clear unread count here - let it be recalculated based on actual messages
        // The unread count will be updated when messages are marked as read
        return { activeConversationId: id };
    }
    return { activeConversationId: id };
  }),

  addMessage: (msg, conversationId) => set((state) => {
    const existingMessages = state.messages[conversationId] || [];
    
    // Check if message already exists (e.g. from optimistic UI)
    const existingIndex = existingMessages.findIndex(m => m.id === msg.id);
    
    let newMessages: Message[];
    if (existingIndex >= 0) {
      // Replace existing message (e.g., optimistic -> real)
      newMessages = [...existingMessages];
      newMessages[existingIndex] = msg;
    } else {
      // For messages from server (status SENT), try to replace optimistic messages
      if (msg.status === MessageStatus.SENT) {
        // First, try exact content match
        let optimisticIndex = existingMessages.findIndex(
          m => m.id.startsWith('temp_') && 
               m.senderId === msg.senderId &&
               m.content.trim() === msg.content.trim() &&
               Math.abs(new Date(m.timestamp).getTime() - new Date(msg.timestamp).getTime()) < 15000
        );
        
        // If no exact match, find the most recent optimistic message from same sender
        // that is still in SENDING state (within 15 seconds)
        if (optimisticIndex === -1) {
          const optimisticMessages = existingMessages
            .map((m, idx) => ({ m, idx }))
            .filter(({ m }) => 
              m.id.startsWith('temp_') && 
              m.senderId === msg.senderId &&
              m.status === MessageStatus.SENDING &&
              Math.abs(new Date(m.timestamp).getTime() - new Date(msg.timestamp).getTime()) < 15000
            )
            .sort((a, b) => new Date(b.m.timestamp).getTime() - new Date(a.m.timestamp).getTime());
          
          if (optimisticMessages.length > 0) {
            // Replace the most recent optimistic message
            optimisticIndex = optimisticMessages[0].idx;
          }
        }
        
        if (optimisticIndex >= 0) {
          // Replace optimistic message
          newMessages = [...existingMessages];
          newMessages[optimisticIndex] = msg;
        } else {
          // New message, append it
          newMessages = [...existingMessages, msg];
        }
      } else {
        // New message, append it
        newMessages = [...existingMessages, msg];
      }
    }

    // Update last message in conversation
    const updatedConvs = state.conversations.map(c => 
        c.id === conversationId ? { ...c, lastMessage: msg } : c
    );

    return {
      messages: { ...state.messages, [conversationId]: newMessages },
      conversations: updatedConvs
    };
  }),

  updateMessageStatus: (messageId, conversationId, status) => set((state) => {
    const msgs = state.messages[conversationId] || [];
    return {
      messages: {
        ...state.messages,
        [conversationId]: msgs.map(m => m.id === messageId ? { ...m, status } : m)
      }
    };
  }),

  deleteMessage: (messageId, conversationId) => set((state) => {
    const msgs = state.messages[conversationId] || [];
    return {
      messages: {
        ...state.messages,
        [conversationId]: msgs.map(m => m.id === messageId ? { ...m, isDeleted: true, content: '' } : m)
      }
    };
  }),

  editMessage: (messageId, conversationId, content) => set((state) => {
    const msgs = state.messages[conversationId] || [];
    return {
      messages: {
        ...state.messages,
        [conversationId]: msgs.map(m => m.id === messageId ? { ...m, content, isEdited: true } : m)
      }
    };
  }),

  updatePresence: (userId, status) => set((state) => {
    // Update presence map
    const newPresence = { ...state.presence, [userId]: status };
    
    // Also update presence in conversation participants
    const updatedConversations = state.conversations.map(conv => ({
      ...conv,
      participants: conv.participants.map(p => 
        p.id === userId ? { ...p, status } : p
      )
    }));
    
    return {
      presence: newPresence,
      conversations: updatedConversations
    };
  }),

  setTyping: (conversationId, userId, isTyping) => set((state) => {
    const currentSet = new Set(state.typingUsers[conversationId] || []);
    if (isTyping) currentSet.add(userId);
    else currentSet.delete(userId);
    return {
      typingUsers: { ...state.typingUsers, [conversationId]: currentSet }
    };
  }),

  incrementUnread: (conversationId) => set((state) => ({
    conversations: state.conversations.map(c => 
        c.id === conversationId ? { ...c, unreadCount: c.unreadCount + 1 } : c
    )
  })),

  clearUnread: (conversationId) => set((state) => ({
    conversations: state.conversations.map(c => 
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
    )
  })),

  recalculateUnreadCount: (conversationId, lastReadAt) => set((state) => {
    const convMessages = state.messages[conversationId] || [];
    let unreadCount = 0;

    if (lastReadAt && convMessages.length > 0) {
      // Count messages that were created after last_read_at
      // Only count messages from others (not our own)
      const currentUserId = state.currentUser?.id;
      unreadCount = convMessages.filter((msg) => {
        if (msg.senderId === currentUserId) return false; // Don't count our own messages
        const msgTime = new Date(msg.timestamp).getTime();
        const readTime = lastReadAt.getTime();
        return msgTime > readTime;
      }).length;
    } else if (!lastReadAt && convMessages.length > 0) {
      // If never read, count all messages from others
      const currentUserId = state.currentUser?.id;
      unreadCount = convMessages.filter((msg) => msg.senderId !== currentUserId).length;
    }

    return {
      conversations: state.conversations.map(c => 
        c.id === conversationId ? { ...c, unreadCount } : c
      )
    };
  }),

  addConversation: (conversation) => set((state) => {
    // Check if conversation already exists
    const exists = state.conversations.some(c => c.id === conversation.id);
    if (exists) {
      return state;
    }
    // Add to beginning of list (most recent first)
    return {
      conversations: [conversation, ...state.conversations]
    };
  }),

  prependMessages: (conversationId, newMessages) => set((state) => {
    const existingMessages = state.messages[conversationId] || [];
    // Filter out duplicates
    const existingIds = new Set(existingMessages.map(m => m.id));
    const uniqueNewMessages = newMessages.filter(m => !existingIds.has(m.id));
    
    return {
      messages: {
        ...state.messages,
        [conversationId]: [...uniqueNewMessages, ...existingMessages]
      }
    };
  }),

  addReadReceipt: (messageId, userId) => set((state) => {
    const currentReceipts = state.readReceipts[messageId] || new Set();
    const newReceipts = new Set(currentReceipts);
    newReceipts.add(userId);
    
    return {
      readReceipts: {
        ...state.readReceipts,
        [messageId]: newReceipts
      }
    };
  }),

  initializeReadReceipts: (readReceipts) => set(() => ({
    readReceipts
  })),

  removeParticipantFromConversation: (conversationId, userId) => set((state) => {
    const updatedConversations = state.conversations.map(conv => {
      if (conv.id === conversationId) {
        return {
          ...conv,
          participants: conv.participants.filter(p => p.id !== userId)
        };
      }
      return conv;
    });
    return { conversations: updatedConversations };
  }),

  updateConversationName: (conversationId, name) => set((state) => {
    const updatedConversations = state.conversations.map(conv => {
      if (conv.id === conversationId) {
        return { ...conv, name };
      }
      return conv;
    });
    return { conversations: updatedConversations };
  }),

  removeConversation: (conversationId) => set((state) => {
    const updatedConversations = state.conversations.filter(c => c.id !== conversationId);
    const updatedMessages = { ...state.messages };
    delete updatedMessages[conversationId];
    
    // If the deleted conversation was active, clear active conversation
    const newActiveConversationId = state.activeConversationId === conversationId ? null : state.activeConversationId;
    
    return {
      conversations: updatedConversations,
      messages: updatedMessages,
      activeConversationId: newActiveConversationId
    };
  }),
}));
