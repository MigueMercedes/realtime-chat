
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
  addConversation: (conversation: Conversation) => void;
  prependMessages: (conversationId: string, newMessages: Message[]) => void;
  addReadReceipt: (messageId: string, userId: string) => void;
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
        // Clear unread when entering a conversation
        // The actual unread count will be updated when last_read_at is updated
        const updatedConvs = state.conversations.map(c => 
            c.id === id ? { ...c, unreadCount: 0 } : c
        );
        return { activeConversationId: id, conversations: updatedConvs };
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
      // Check if there's an optimistic message with same content and sender
      // (to replace temp messages when server responds)
      const optimisticIndex = existingMessages.findIndex(
        m => m.id.startsWith('temp_') && 
             m.content === msg.content && 
             m.senderId === msg.senderId &&
             Math.abs(new Date(m.timestamp).getTime() - new Date(msg.timestamp).getTime()) < 5000
      );
      
      if (optimisticIndex >= 0) {
        // Replace optimistic message
        newMessages = [...existingMessages];
        newMessages[optimisticIndex] = msg;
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
