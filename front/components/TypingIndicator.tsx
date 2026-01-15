
import React from 'react';
import { useChatStore } from '../store/chatStore';

interface Props {
  conversationId: string;
}

const TypingIndicator: React.FC<Props> = ({ conversationId }) => {
  const typingUsers = useChatStore((state) => state.typingUsers[conversationId]);
  const conversations = useChatStore((state) => state.conversations);
  
  const typingUserIds = typingUsers ? Array.from(typingUsers) : [];
  
  if (typingUserIds.length === 0) return null;

  const getUsername = (id: string) => {
    const conv = conversations.find(c => c.id === conversationId);
    const participant = conv?.participants.find(p => p.id === id);
    return participant?.name || 'Someone';
  };

  const text = typingUserIds.length === 1 
    ? `${getUsername(typingUserIds[0])} is typing...`
    : `${typingUserIds.length} people are typing...`;

  return (
    <div className="flex items-center space-x-2 px-4 py-1 text-xs text-gray-500 italic animate-pulse">
      <div className="flex space-x-1">
        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
        <div className="w-1 h-1 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
      </div>
      <span>{text}</span>
    </div>
  );
};

export default TypingIndicator;
