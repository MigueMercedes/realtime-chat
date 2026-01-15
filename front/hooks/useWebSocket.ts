
import { useEffect, useRef, useCallback } from 'react';
import { useChatStore } from '../store/chatStore';
import { WSPayload, MessageStatus, UserStatus } from '../types/chat';

const WS_URL = 'wss://mock.nexus-chat.com/ws'; // Conceptual URL

export const useWebSocket = () => {
  const socketRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<number | null>(null);
  const { 
    addMessage, 
    updateMessageStatus, 
    updatePresence, 
    setTyping, 
    activeConversationId,
    incrementUnread,
    currentUser
  } = useChatStore();

  const connect = useCallback(() => {
    if (!currentUser) return;

    // Use a mock socket or real one if URL is valid
    // For this demo, we'll simulate events for testing UI
    console.log('Connecting to WebSocket...');
    
    // In a real app: socketRef.current = new WebSocket(WS_URL);
    // Since we don't have a backend, we simulate the WS interface
    const socket = {
      send: (data: string) => console.log('WS SEND:', JSON.parse(data)),
      close: () => console.log('WS CLOSED'),
      readyState: WebSocket.OPEN
    } as unknown as WebSocket;

    socketRef.current = socket;

    // Simulate heartbeats and incoming events
    const simulateEvent = (payload: WSPayload) => {
        handleMessage({ data: JSON.stringify(payload) } as MessageEvent);
    };

    // Auto-join current user
    socket.send(JSON.stringify({ event: 'join', data: { userId: currentUser.id } }));
  }, [currentUser]);

  const handleMessage = useCallback((event: MessageEvent) => {
    try {
      const payload: WSPayload = JSON.parse(event.data);
      const { event: eventType, data } = payload;

      switch (eventType) {
        case 'message':
          if (data.conversationId === activeConversationId) {
            addMessage(data, data.conversationId);
            // Send read receipt if active
            socketRef.current?.send(JSON.stringify({ 
                event: 'read', 
                data: { messageId: data.id, conversationId: data.conversationId } 
            }));
          } else {
            addMessage(data, data.conversationId);
            incrementUnread(data.conversationId);
          }
          break;
        case 'read_receipt':
          updateMessageStatus(data.messageId, data.conversationId, MessageStatus.READ);
          break;
        case 'presence':
          updatePresence(data.userId, data.status);
          break;
        case 'typing':
          setTyping(data.conversationId, data.userId, data.isTyping);
          break;
        default:
          console.warn('Unhandled WS event:', eventType);
      }
    } catch (err) {
      console.error('Failed to parse WS message', err);
    }
  }, [activeConversationId, addMessage, updateMessageStatus, updatePresence, setTyping, incrementUnread]);

  useEffect(() => {
    connect();
    return () => {
      if (socketRef.current) socketRef.current.close();
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
    };
  }, [connect]);

  const sendMessage = useCallback((conversationId: string, content: string) => {
    if (!socketRef.current || !currentUser) return;
    
    const newMessage = {
        id: `msg_${Date.now()}`,
        conversationId,
        senderId: currentUser.id,
        content,
        timestamp: new Date().toISOString(),
        status: MessageStatus.SENDING
    };

    // Optimistic UI
    addMessage(newMessage, conversationId);

    // Send to server
    socketRef.current.send(JSON.stringify({
        event: 'message',
        data: newMessage
    }));

    // Mock server ACK
    setTimeout(() => {
        updateMessageStatus(newMessage.id, conversationId, MessageStatus.SENT);
    }, 500);
  }, [currentUser, addMessage, updateMessageStatus]);

  const sendTyping = useCallback((conversationId: string, isTyping: boolean) => {
    socketRef.current?.send(JSON.stringify({
        event: 'typing',
        data: { conversationId, isTyping }
    }));
  }, []);

  return { sendMessage, sendTyping };
};
