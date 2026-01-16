import React, { useState, useEffect } from 'react';
import { useChatStore } from '../store/chatStore';
import { chatService } from '../services/chat.service';

interface Props {
  conversationId: string | null;
}

const LoadMoreMessagesButton: React.FC<Props> = ({ conversationId }) => {
  const { messages, prependMessages } = useChatStore();
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const LIMIT = 50;

  if (!conversationId) return null;

  const convMessages = messages[conversationId] || [];

  // Initialize hasMore based on initial message count
  useEffect(() => {
    if (convMessages.length === 0) {
      setHasMore(false);
    } else if (convMessages.length < LIMIT) {
      // If we have fewer messages than the limit, there are no more messages
      setHasMore(false);
    } else {
      // If we have exactly the limit, there might be more messages
      setHasMore(true);
    }
  }, [conversationId, convMessages.length]);

  if (convMessages.length === 0 || !hasMore) return null;

  const handleLoadMore = async () => {
    if (loading) return;

    setLoading(true);
    try {
      // Get the oldest message timestamp as cursor
      const oldestMessage = convMessages[0];
      const cursor = oldestMessage.id;

      // Load messages before this cursor
      const olderMessages = await chatService.getMessages(conversationId, LIMIT, cursor);

      if (olderMessages.length === 0 || olderMessages.length < LIMIT) {
        // No more messages available if we got fewer than the limit
        setHasMore(false);
      }
      
      if (olderMessages.length > 0) {
        prependMessages(conversationId, olderMessages);
      }
    } catch (error) {
      console.error('Failed to load more messages:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex justify-center mb-4">
      <button
        onClick={handleLoadMore}
        disabled={loading}
        className="px-4 py-2 text-sm text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
      >
        {loading ? (
          <>
            <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-indigo-600"></div>
            <span>Loading...</span>
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
            </svg>
            <span>Load older messages</span>
          </>
        )}
      </button>
    </div>
  );
};

export default LoadMoreMessagesButton;
