
import React, { useEffect, useRef, useState } from 'react';
import { useChatStore } from '../store/chatStore';
import MessageBubble from './MessageBubble';
import MessageInput, { MessageInputRef } from './MessageInput';
import TypingIndicator from './TypingIndicator';
import { useWebSocket } from '../hooks/useWebSocket';
import PresenceIndicator from './PresenceIndicator';
import { formatLastSeen } from '../src/utils/date.util';
import ConversationDetails from './ConversationDetails';
import LoadMoreMessagesButton from './LoadMoreMessagesButton';
import Avatar from './Avatar';
import { MessageStatus } from '../types/chat';

const ChatWindow: React.FC = () => {
  const { activeConversationId, conversations, messages, presence, currentUser, recalculateUnreadCount } = useChatStore();
  const { sendMessage, sendTyping, sendPresence, sendRead } = useWebSocket();
  const [showConversationDetails, setShowConversationDetails] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const messageInputRef = useRef<MessageInputRef>(null);
  const inactivityTimeoutRef = useRef<number | null>(null);
  const lastReadMessageIdRef = useRef<string | null>(null);
  const AWAY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes of inactivity

  const activeConv = conversations.find(c => c.id === activeConversationId);
  const convMessages = activeConversationId ? messages[activeConversationId] || [] : [];
  const isGroup = activeConv?.name !== undefined;
  const otherParticipant = isGroup 
    ? null 
    : activeConv?.participants.find(p => p.id !== currentUser?.id) || activeConv?.participants[0];

  // Scroll to bottom when conversation changes
  useEffect(() => {
    if (activeConversationId && scrollRef.current) {
      // Use requestAnimationFrame to ensure DOM is rendered
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }
  }, [activeConversationId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      // Use requestAnimationFrame to ensure DOM is rendered
      requestAnimationFrame(() => {
        if (scrollRef.current) {
          scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
      });
    }
  }, [convMessages]);

  // Focus input when conversation changes
  useEffect(() => {
    if (activeConversationId) {
      // Small delay to ensure MessageInput is rendered
      const timer = setTimeout(() => {
        messageInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeConversationId]);

  // Mark all unread messages as read when opening conversation
  useEffect(() => {
    if (!activeConversationId || !currentUser?.id) return;

    const convMessages = messages[activeConversationId] || [];
    if (convMessages.length === 0) return;

    // Mark entire conversation as read by sending read event with the last message
    // This updates last_read_at to current time, marking all messages as read
    // This ensures that on refresh, these messages won't be counted as unread
    const lastMessage = convMessages[convMessages.length - 1];
    
    // Small delay to ensure conversation is fully loaded
    const markAsReadTimeout = setTimeout(() => {
      // Send read event with last message to mark entire conversation as read
      // This updates last_read_at in the database to the current time
      sendRead(activeConversationId, lastMessage.id);
      // Clear unread count (should be 0 since we just marked everything as read)
      const { clearUnread } = useChatStore.getState();
      clearUnread(activeConversationId);
    }, 300);

    return () => clearTimeout(markAsReadTimeout);
  }, [activeConversationId, currentUser?.id, sendRead, recalculateUnreadCount]);

  // Mark new messages as read when they arrive in active conversation
  useEffect(() => {
    if (!activeConversationId || !currentUser?.id) return;

    const convMessages = messages[activeConversationId] || [];
    if (convMessages.length === 0) return;

    // Get the last message
    const lastMessage = convMessages[convMessages.length - 1];
    
    // Check if this is a new message we haven't marked as read yet
    if (lastMessage && 
        lastMessage.senderId !== currentUser.id && 
        lastMessage.id !== lastReadMessageIdRef.current) {
      
      // Update ref to track this message
      lastReadMessageIdRef.current = lastMessage.id;
      
      // Small delay to ensure message is fully processed
      const markAsReadTimeout = setTimeout(() => {
        sendRead(activeConversationId, lastMessage.id);
        // Clear unread count (should be 0 since conversation is active)
        const { clearUnread } = useChatStore.getState();
        clearUnread(activeConversationId);
      }, 200);

      return () => clearTimeout(markAsReadTimeout);
    }
  }, [convMessages, activeConversationId, currentUser?.id, sendRead, recalculateUnreadCount]);

  // Reset last read message ref when conversation changes
  useEffect(() => {
    lastReadMessageIdRef.current = null;
  }, [activeConversationId]);

  // Mark new messages as read when they arrive in active conversation
  useEffect(() => {
    if (!activeConversationId || !currentUser?.id) return;

    const convMessages = messages[activeConversationId] || [];
    if (convMessages.length === 0) return;

    // Get the last message
    const lastMessage = convMessages[convMessages.length - 1];
    
    // If the last message is from someone else and conversation is active, mark it as read
    if (lastMessage && lastMessage.senderId !== currentUser.id) {
      // Small delay to ensure message is fully processed
      const markAsReadTimeout = setTimeout(() => {
        sendRead(activeConversationId, lastMessage.id);
      }, 100);

      return () => clearTimeout(markAsReadTimeout);
    }
  }, [convMessages.length, activeConversationId, currentUser?.id, sendRead, messages]);

  // Auto-away detection based on user activity
  useEffect(() => {
    if (!currentUser?.id) return;

    const resetAwayTimeout = () => {
      // Clear existing timeout
      if (inactivityTimeoutRef.current) {
        clearTimeout(inactivityTimeoutRef.current);
      }

      // Set user back to online if they were away
      const currentStatus = presence[currentUser.id];
      if (currentStatus === 'away') {
        sendPresence('online');
      }

      // Set new timeout to go away after inactivity
      inactivityTimeoutRef.current = window.setTimeout(() => {
        sendPresence('away');
      }, AWAY_TIMEOUT_MS);
    };

    // Reset timeout on user activity
    const handleActivity = () => {
      resetAwayTimeout();
    };

    // Handle page visibility changes
    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Page is hidden, set away
        if (inactivityTimeoutRef.current) {
          clearTimeout(inactivityTimeoutRef.current);
        }
        sendPresence('away');
      } else {
        // Page is visible again, set online and reset timeout
        sendPresence('online');
        resetAwayTimeout();
      }
    };

    // Listen to user activity events
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('scroll', handleActivity, true);
    window.addEventListener('touchstart', handleActivity);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Initial timeout setup
    resetAwayTimeout();

    return () => {
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('scroll', handleActivity, true);
      window.removeEventListener('touchstart', handleActivity);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (inactivityTimeoutRef.current) {
        clearTimeout(inactivityTimeoutRef.current);
      }
    };
  }, [currentUser?.id, presence, sendPresence]);

  if (!activeConv) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-gray-50 text-gray-400">
        <div className="bg-white p-8 rounded-3xl shadow-sm flex flex-col items-center">
          <div className="w-16 h-16 bg-indigo-100 rounded-2xl flex items-center justify-center text-indigo-500 mb-4">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-gray-700">Select a conversation</h3>
          <p className="text-sm">Choose someone from the left to start chatting</p>
        </div>
      </div>
    );
  }

  const status = otherParticipant ? (presence[otherParticipant.id] || otherParticipant.status) : 'offline';
  const participantCount = activeConv?.participants.length || 0;

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f9fafb]">
      {/* Header */}
      <div className="px-6 py-4 bg-white border-b border-gray-100 flex items-center justify-between shadow-sm z-10">
        <div className="flex items-center">
          <div className="relative">
            {isGroup ? (
              <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center border border-gray-100">
                <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
            ) : (
              <>
                <Avatar 
                  name={otherParticipant?.name || 'Unknown'} 
                  avatar={otherParticipant?.avatar} 
                  size="md"
                  className="border border-gray-100"
                />
                {otherParticipant && (
                  <div className="absolute bottom-0 right-0">
                    <PresenceIndicator status={status as any} size="sm" />
                  </div>
                )}
              </>
            )}
          </div>
          <div className="ml-4">
            <h2 className="text-sm font-bold text-gray-800">
              {activeConv.name || otherParticipant?.name || 'Unknown'}
            </h2>
            <p className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold">
              {isGroup 
                ? `${participantCount} ${participantCount === 1 ? 'member' : 'members'}`
                : status === 'online' 
                  ? 'Active now' 
                  : status === 'away' 
                    ? 'Away' 
                    : otherParticipant?.lastSeen
                      ? `Last seen ${formatLastSeen(otherParticipant.lastSeen)}`
                      : 'Offline'
              }
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-3 text-gray-400">
            <button 
              onClick={() => setShowConversationDetails(true)}
              className="hover:text-indigo-600 transition-colors p-2 rounded-full hover:bg-indigo-50"
              title="Conversation details"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
        </div>
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-6 scroll-smooth"
      >
        <LoadMoreMessagesButton conversationId={activeConversationId} />
        <div className="flex flex-col">
          {convMessages.map((msg, idx) => (
            <MessageBubble 
              key={msg.id} 
              message={msg} 
              onReply={(msg) => {
                // Dispatch custom event for MessageInput to listen
                window.dispatchEvent(new CustomEvent('message-reply', { detail: msg }));
              }}
            />
          ))}
          <TypingIndicator conversationId={activeConv.id} />
        </div>
      </div>

      {/* Input */}
      <MessageInput 
        ref={messageInputRef}
        onSendMessage={(content, replyToId) => sendMessage(activeConv.id, content, replyToId)}
        onTyping={(isTyping) => sendTyping(activeConv.id, isTyping)}
      />

      {showConversationDetails && activeConversationId && (
        <ConversationDetails
          conversationId={activeConversationId}
          onClose={() => setShowConversationDetails(false)}
        />
      )}
    </div>
  );
};

export default ChatWindow;
