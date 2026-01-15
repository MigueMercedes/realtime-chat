import { Conversation, Message, User, UserStatus, MessageStatus } from '../../types/chat';

// Backend types (snake_case from Prisma)
interface BackendConversation {
  id: string;
  type: string;
  name?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  participants: BackendParticipant[];
  _presence?: Record<string, string | { status: string; last_seen_at: string }>; // Optional presence map: userId -> status or {status, last_seen_at}
}

interface BackendParticipant {
  id: string;
  conversation_id: string;
  user_id: string;
  role: string;
  joined_at: string;
  last_read_at?: string | null;
  is_muted: boolean;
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

export function transformMessage(backendMsg: BackendMessage): Message {
  return {
    id: backendMsg.id,
    conversationId: backendMsg.conversation_id,
    senderId: backendMsg.sender_id,
    content: backendMsg.content,
    timestamp: backendMsg.created_at,
    status: MessageStatus.SENT, // Backend doesn't track delivery status, default to SENT
    isEdited: backendMsg.is_edited,
    isDeleted: backendMsg.is_deleted,
    replyToId: backendMsg.reply_to_id || undefined,
  };
}

export function transformParticipant(backendPart: BackendParticipant, presenceData?: string | { status: string; last_seen_at: string }): User {
  // For now, we don't have user details, so we'll create a basic user
  // In a real app, you'd fetch user details from a users service
  
  let status: UserStatus;
  let lastSeen: string | undefined;
  
  if (typeof presenceData === 'string') {
    // Legacy format: just status string
    status = transformPresenceStatus(presenceData);
  } else if (presenceData && typeof presenceData === 'object') {
    // New format: object with status and last_seen_at
    status = transformPresenceStatus(presenceData.status);
    lastSeen = presenceData.last_seen_at;
  } else {
    status = UserStatus.OFFLINE; // Default to offline if no presence info
  }
  
  return {
    id: backendPart.user_id,
    name: `User ${backendPart.user_id.slice(0, 8)}`, // Temporary name
    avatar: `https://i.pravatar.cc/150?u=${backendPart.user_id}`,
    status,
    lastSeen,
  };
}

export function transformConversation(
  backendConv: BackendConversation,
  lastMessage?: Message,
  unreadCount: number = 0
): Conversation {
  const participants = backendConv.participants.map(p => {
    const presenceData = backendConv._presence?.[p.user_id];
    return transformParticipant(p, presenceData);
  });

  return {
    id: backendConv.id,
    name: backendConv.name || undefined,
    participants,
    lastMessage,
    unreadCount,
  };
}

export function transformPresenceStatus(status: string): UserStatus {
  switch (status.toLowerCase()) {
    case 'online':
      return UserStatus.ONLINE;
    case 'away':
      return UserStatus.AWAY;
    case 'offline':
    default:
      return UserStatus.OFFLINE;
  }
}

