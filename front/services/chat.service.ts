
import { Message, MessageStatus, User, Conversation, UserStatus } from '../types/chat';

export const chatService = {
  createMessage: (senderId: string, conversationId: string, content: string): Message => ({
    id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
    conversationId,
    senderId,
    content,
    timestamp: new Date().toISOString(),
    status: MessageStatus.SENDING,
  }),

  getInitialData: async () => {
    // Simulate API delay
    await new Promise(r => setTimeout(r, 800));
    
    const currentUser: User = {
      id: 'me_123',
      name: 'Alex Johnson',
      avatar: 'https://i.pravatar.cc/150?u=me_123',
      status: UserStatus.ONLINE
    };

    const participants: User[] = [
      { id: 'user_1', name: 'John Doe', avatar: 'https://i.pravatar.cc/150?u=user_1', status: UserStatus.ONLINE },
      { id: 'user_2', name: 'Sarah Smith', avatar: 'https://i.pravatar.cc/150?u=user_2', status: UserStatus.AWAY },
      { id: 'user_3', name: 'Nexus AI', avatar: 'https://i.pravatar.cc/150?u=user_3', status: UserStatus.ONLINE },
    ];

    const conversations: Conversation[] = [
      {
        id: 'conv_1',
        name: 'Design Team',
        unreadCount: 2,
        participants: [participants[0], participants[1]],
        lastMessage: {
          id: 'm1',
          conversationId: 'conv_1',
          senderId: 'user_1',
          content: 'Hey, did you see the new designs?',
          timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
          status: MessageStatus.READ
        }
      },
      {
        id: 'conv_2',
        name: 'John Doe',
        unreadCount: 0,
        participants: [participants[0]],
        lastMessage: {
          id: 'm2',
          conversationId: 'conv_2',
          senderId: 'user_1',
          content: 'Catch up later?',
          timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
          status: MessageStatus.DELIVERED
        }
      }
    ];

    const initialMessages: Record<string, Message[]> = {
      'conv_1': [
        {
          id: 'm0',
          conversationId: 'conv_1',
          senderId: 'user_2',
          content: 'The prototypes are ready.',
          timestamp: new Date(Date.now() - 1000 * 60 * 10).toISOString(),
          status: MessageStatus.READ
        },
        {
          id: 'm1',
          conversationId: 'conv_1',
          senderId: 'user_1',
          content: 'Hey, did you see the new designs?',
          timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
          status: MessageStatus.READ
        }
      ],
      'conv_2': [
        {
          id: 'm2',
          conversationId: 'conv_2',
          senderId: 'user_1',
          content: 'Catch up later?',
          timestamp: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
          status: MessageStatus.DELIVERED
        }
      ]
    };

    return { currentUser, conversations, initialMessages };
  }
};
