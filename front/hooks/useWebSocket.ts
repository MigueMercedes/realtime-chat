import { useEffect, useRef, useCallback } from 'react';
import { useChatStore } from '../store/chatStore';
import { WSPayload, MessageStatus, UserStatus } from '../types/chat';
import { API_CONFIG } from '../src/config/api.config';
import { authService } from '../src/services/auth.service';
import { transformMessage, transformPresenceStatus, transformConversation } from '../src/utils/dataTransform.util';
import { chatService } from '../services/chat.service';

const MAX_RECONNECT_ATTEMPTS = 5;
const INITIAL_RECONNECT_DELAY = 1000; // 1 second
const MAX_RECONNECT_DELAY = 30000; // 30 seconds

export const useWebSocket = () => {
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const isManualCloseRef = useRef<boolean>(false);
  const processedMessagesRef = useRef<Set<string>>(new Set()); // Track processed message IDs to prevent duplicates
  const joinedRoomsRef = useRef<Set<string>>(new Set());
  
  const { 
    addMessage, 
    updateMessageStatus, 
    updatePresence, 
    setTyping, 
    activeConversationId,
    incrementUnread,
    recalculateUnreadCount,
    currentUser,
    setActiveConversation,
    messages,
    addReadReceipt,
    addConversation
  } = useChatStore();

  const connect = useCallback(() => {
    if (!currentUser) return;

    // Prevent multiple connections
    if (socketRef.current && socketRef.current.readyState === WebSocket.CONNECTING) {
      return;
    }
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      return;
    }

    const token = authService.getToken();
    if (!token) {
      console.warn('No token available for WebSocket connection');
      return;
    }

    try {
      const wsUrl = `${API_CONFIG.wsURL}?token=${encodeURIComponent(token)}`;
      console.log('Connecting to WebSocket...', wsUrl.replace(token, '***'));
      
      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onopen = async () => {
        console.log('WebSocket connected');
        reconnectAttemptsRef.current = 0;
        
        // Sync missed messages for all conversations
        const syncPromises: Promise<void>[] = [];
        const currentMessages = useChatStore.getState().messages;
        const currentActiveConversationId = useChatStore.getState().activeConversationId;
        const currentUserState = useChatStore.getState().currentUser;
        
        Object.keys(currentMessages).forEach((conversationId) => {
          const convMessages = currentMessages[conversationId];
          if (convMessages && convMessages.length > 0) {
            // Get the most recent message timestamp
            const lastMessage = convMessages[convMessages.length - 1];
            const lastTimestamp = new Date(lastMessage.timestamp);
            
            // Sync messages after last timestamp
            syncPromises.push(
              chatService.getMessages(conversationId, 50, undefined, lastTimestamp)
                .then((missedMessages) => {
                  // Add missed messages to store
                  missedMessages.forEach(msg => {
                    addMessage(msg, conversationId);
                    if (msg.senderId !== currentUserState?.id && conversationId !== currentActiveConversationId) {
                      incrementUnread(conversationId);
                    }
                  });
                })
                .catch((err) => {
                  console.error(`Failed to sync messages for conversation ${conversationId}:`, err);
                })
            );
          }
        });
        
        // Wait for all syncs to complete
        await Promise.all(syncPromises);
        
        // Rejoin all previously joined rooms
        joinedRoomsRef.current.forEach((conversationId) => {
          socket.send(JSON.stringify({
            event: 'join',
            data: { conversationId }
          }));
        });

        // Join active conversation if any
        if (currentActiveConversationId) {
          socket.send(JSON.stringify({
            event: 'join',
            data: { conversationId: currentActiveConversationId }
          }));
          joinedRoomsRef.current.add(currentActiveConversationId);
        }
      };

      socket.onmessage = (event: MessageEvent) => {
        handleMessage(event);
      };

      socket.onerror = (error) => {
        console.error('WebSocket error:', error);
      };

      socket.onclose = (event) => {
        console.log('WebSocket closed', event.code, event.reason);
        socketRef.current = null;

        // Attempt reconnect if not manual close and not exceeded max attempts
        if (!isManualCloseRef.current && reconnectAttemptsRef.current < MAX_RECONNECT_ATTEMPTS) {
          const delay = Math.min(
            INITIAL_RECONNECT_DELAY * Math.pow(2, reconnectAttemptsRef.current),
            MAX_RECONNECT_DELAY
          );
          
          console.log(`Reconnecting in ${delay}ms (attempt ${reconnectAttemptsRef.current + 1}/${MAX_RECONNECT_ATTEMPTS})`);
          
          reconnectTimeoutRef.current = window.setTimeout(() => {
            reconnectAttemptsRef.current++;
            connect();
          }, delay);
        } else if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
          console.error('Max reconnection attempts reached');
        }
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
    }
  }, [currentUser?.id, addMessage, incrementUnread]);

  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const payload: WSPayload = JSON.parse(event.data);
      const { event: eventType, data } = payload;

      switch (eventType) {
        case 'message':
          // Prevent processing the same message twice
          if (processedMessagesRef.current.has(data.id)) {
            // Message already processed, skip
            break;
          }
          
          // Transform backend message to frontend format
          try {
            const message = transformMessage({
              id: data.id,
              conversation_id: data.conversationId,
              sender_id: data.senderId,
              content: data.content,
              message_type: data.messageType || 'text',
              reply_to_id: data.replyToId || null,
              is_edited: data.isEdited || false,
              is_deleted: false,
              created_at: data.timestamp,
              updated_at: data.timestamp,
            });

            // Update status to SENT (server confirmed)
            // If this is our own message (optimistic), replace the temp one
            const messageWithStatus = { ...message, status: MessageStatus.SENT };

            // Force immediate update for our own messages to replace optimistic ones
            const isOwnMessage = data.senderId === currentUser?.id;
            
            // Mark message as processed
            processedMessagesRef.current.add(data.id);
            
            // Always add the message (store will handle replacing optimistic ones)
            addMessage(messageWithStatus, data.conversationId);
            
            // IMPORTANT: Never increment unread count for own messages
            // Only handle read receipts and unread counts for messages from others
            if (!isOwnMessage) {
              if (data.conversationId === activeConversationId) {
                // Conversation is active, mark as read immediately
                // Send read event to update last_read_at in database
                // This marks the conversation as read and sends read receipt to sender
                socketRef.current?.send(JSON.stringify({ 
                  event: 'read', 
                  data: { conversationId: data.conversationId, messageId: data.id } 
                }));
                // Clear unread count since conversation is active
                const { clearUnread } = useChatStore.getState();
                clearUnread(data.conversationId);
              } else {
                // Conversation is not active, increment unread count
                // This will be recalculated correctly when the conversation is opened
                incrementUnread(data.conversationId);
              }
            }
            // If isOwnMessage is true, do nothing - don't increment unread count
          } catch (err) {
            console.error('Failed to transform message:', err);
          }
          break;

        case 'read_receipt':
          if (data.messageId && data.conversationId && data.userId) {
            addReadReceipt(data.messageId, data.userId);
            
            // Update message status to READ if it's our own message
            const { messages, currentUser: storeCurrentUser } = useChatStore.getState();
            const convMessages = messages[data.conversationId] || [];
            const message = convMessages.find(m => m.id === data.messageId);
            
            // Only update status to READ if it's our own message and not already READ
            if (message && message.senderId === storeCurrentUser?.id && message.status !== MessageStatus.READ) {
              updateMessageStatus(data.messageId, data.conversationId, MessageStatus.READ);
            }
          }
          break;

        case 'message_edited':
          if (data.messageId && data.conversationId && data.content) {
            const { editMessage } = useChatStore.getState();
            editMessage(data.messageId, data.conversationId, data.content);
          }
          break;

        case 'message_deleted':
          if (data.messageId && data.conversationId) {
            const { deleteMessage } = useChatStore.getState();
            deleteMessage(data.messageId, data.conversationId);
          }
          break;

        case 'presence':
          if (data.userId && data.status) {
            updatePresence(data.userId, transformPresenceStatus(data.status));
            // Update lastSeen if provided in the event
            if (data.lastSeenAt) {
              const { conversations, setConversations } = useChatStore.getState();
              const updatedConvs = conversations.map(conv => ({
                ...conv,
                participants: conv.participants.map(p => 
                  p.id === data.userId ? { ...p, lastSeen: data.lastSeenAt } : p
                )
              }));
              setConversations(updatedConvs);
            }
          }
          break;

        case 'typing':
          if (data.conversationId && data.userId !== undefined) {
            setTyping(data.conversationId, data.userId, data.isTyping);
          }
          break;

        case 'participant_joined':
          // Could update conversation participants if needed
          console.log('Participant joined:', data);
          break;

        case 'participant_left':
          // Could update conversation participants if needed
          console.log('Participant left:', data);
          break;

        case 'participant_added':
          // Update conversation with new participant
          try {
            const { conversation } = data;
            const updatedConversation = transformConversation(conversation);
            const { setConversations, conversations } = useChatStore.getState();
            const updatedConvs = conversations.map(c => 
              c.id === conversation.id ? updatedConversation : c
            );
            setConversations(updatedConvs);
          } catch (err) {
            console.error('Failed to update conversation with new participant:', err);
          }
          break;

        case 'participant_removed':
          // Remove participant from conversation
          try {
            const { conversationId, userId } = data;
            const { removeParticipantFromConversation } = useChatStore.getState();
            removeParticipantFromConversation(conversationId, userId);
          } catch (err) {
            console.error('Failed to remove participant from conversation:', err);
          }
          break;

        case 'conversation_created':
          // Transform backend conversation to frontend format
          try {
            const conversation = transformConversation(data);
            addConversation(conversation);
          } catch (err) {
            console.error('Failed to transform conversation:', err);
          }
          break;

        case 'conversation_updated':
          // Update conversation name
          try {
            const { id, name } = data;
            const { updateConversationName } = useChatStore.getState();
            updateConversationName(id, name);
          } catch (err) {
            console.error('Failed to update conversation:', err);
          }
          break;

        case 'conversation_deleted':
          // Remove conversation from store
          try {
            const { conversationId } = data;
            const { removeConversation } = useChatStore.getState();
            removeConversation(conversationId);
          } catch (err) {
            console.error('Failed to remove conversation:', err);
          }
          break;

        case 'error':
          console.error('WebSocket error from server:', data.message);
          break;

        default:
          console.warn('Unhandled WS event:', eventType, data);
      }
    } catch (err) {
      console.error('Failed to parse WS message', err);
    }
  }, [activeConversationId, addMessage, updateMessageStatus, updatePresence, setTyping, incrementUnread, addConversation]);

  // Join room when active conversation changes
  useEffect(() => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    if (!activeConversationId) return;

    // Leave previous room if needed (optional, backend handles this)
    // Join new room
    if (!joinedRoomsRef.current.has(activeConversationId)) {
      socketRef.current.send(JSON.stringify({
        event: 'join',
        data: { conversationId: activeConversationId }
      }));
      joinedRoomsRef.current.add(activeConversationId);
    }
  }, [activeConversationId]);

  // Connect on mount and when currentUser changes
  useEffect(() => {
    if (!currentUser?.id) return;

    isManualCloseRef.current = false;
    processedMessagesRef.current.clear(); // Clear processed messages on reconnect
    
    // Only connect if not already connected
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    connect();

    return () => {
      isManualCloseRef.current = true;
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }
      joinedRoomsRef.current.clear();
    };
  }, [currentUser?.id, connect]); // Removed 'messages' to prevent unnecessary reconnections

  const sendMessage = useCallback((conversationId: string, content: string, replyToId?: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      console.warn('WebSocket not connected');
      return;
    }
    
    if (!currentUser) {
      console.warn('No current user');
      return;
    }

    // Optimistic UI - create temporary message
    // We'll use a pattern that can be matched when server responds
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const optimisticMessage = {
      id: tempId,
      conversationId,
      senderId: currentUser.id,
      content,
      timestamp: new Date().toISOString(),
      status: MessageStatus.SENDING,
      replyToId,
    };

    addMessage(optimisticMessage, conversationId);

    // Send to server (backend expects: conversationId, content, messageType?, replyToId?)
    socketRef.current.send(JSON.stringify({
      event: 'message',
      data: {
        conversationId,
        content,
        replyToId,
      }
    }));

    // Fallback: If server doesn't respond within 5 seconds, update status to SENT
    // This handles cases where the WebSocket message might be missed
    setTimeout(() => {
      const { messages, updateMessageStatus } = useChatStore.getState();
      const convMessages = messages[conversationId] || [];
      const stillSending = convMessages.find(m => m.id === tempId && m.status === MessageStatus.SENDING);
      if (stillSending) {
        // Update to SENT as fallback (message was likely sent but we didn't get the confirmation)
        updateMessageStatus(tempId, conversationId, MessageStatus.SENT);
      }
    }, 5000);
  }, [currentUser, addMessage]);

  const sendTyping = useCallback((conversationId: string, isTyping: boolean) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    
    socketRef.current.send(JSON.stringify({
      event: 'typing',
      data: { conversationId, isTyping }
    }));
  }, []);

  const sendPresence = useCallback((status: 'online' | 'away' | 'offline') => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    
    socketRef.current.send(JSON.stringify({
      event: 'presence',
      data: { status }
    }));
  }, []);

  const sendRead = useCallback((conversationId: string, messageId: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    
    socketRef.current.send(JSON.stringify({
      event: 'read',
      data: { 
        conversationId, 
        messageId: messageId || undefined 
      }
    }));

    // If conversation is active, clear unread count (should be 0)
    // The actual recalculation will happen when we refresh or get updated data
    if (conversationId === activeConversationId) {
      const { clearUnread } = useChatStore.getState();
      clearUnread(conversationId);
    }
  }, [activeConversationId]);

  return { sendMessage, sendTyping, sendPresence, sendRead };
};
