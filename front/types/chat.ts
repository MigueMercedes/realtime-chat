
export enum UserStatus {
  ONLINE = 'online',
  AWAY = 'away',
  OFFLINE = 'offline'
}

export enum MessageStatus {
  SENDING = 'sending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed'
}

export interface User {
  id: string;
  name: string;
  avatar: string;
  status: UserStatus;
  lastSeen?: string;
  role?: string; // 'owner' | 'admin' | 'member'
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  timestamp: string;
  status: MessageStatus;
  isEdited?: boolean;
  isDeleted?: boolean;
  replyToId?: string;
}

export interface Conversation {
  id: string;
  participants: User[];
  lastMessage?: Message;
  unreadCount: number;
  name?: string; // For groups
}

export type ChatEvent = 
  | 'join' 
  | 'leave' 
  | 'message' 
  | 'message_edited' 
  | 'message_deleted' 
  | 'typing' 
  | 'read' 
  | 'read_receipt' 
  | 'presence' 
  | 'participant_joined' 
  | 'participant_left'
  | 'participant_added'
  | 'participant_removed'
  | 'conversation_created'
  | 'conversation_updated'
  | 'conversation_deleted'
  | 'error';

export interface WSPayload {
  event: ChatEvent;
  data: any;
}
