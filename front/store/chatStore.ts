
import { create } from 'zustand';
import { User, Conversation, Message, UserStatus, MessageStatus } from '../types/chat';

interface ChatState {
  currentUser: User | null;
  conversations: Conversation[];
  activeConversationId: string | null;
  messages: Record<string, Message[]>; // Map of conversationId -> Message[]
  presence: Record<string, UserStatus>; // Map of userId -> UserStatus
  typingUsers: Record<string, Set<string>>; // Map of conversationId -> Set of userIds typing
  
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
}

export const useChatStore = create<ChatState>((set) => ({
  currentUser: null,
  conversations: [],
  activeConversationId: null,
  messages: {},
  presence: {},
  typingUsers: {},

  setCurrentUser: (user) => set({ currentUser: user }),
  
  setConversations: (conversations) => set({ conversations }),
  
  setActiveConversation: (id) => set((state) => {
    if (id) {
        // Clear unread when entering a conversation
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
    const exists = existingMessages.some(m => m.id === msg.id);
    const newMessages = exists 
      ? existingMessages.map(m => m.id === msg.id ? msg : m)
      : [...existingMessages, msg];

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
        [conversationId]: msgs.filter(m => m.id !== messageId)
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

  updatePresence: (userId, status) => set((state) => ({
    presence: { ...state.presence, [userId]: status }
  })),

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
}));
