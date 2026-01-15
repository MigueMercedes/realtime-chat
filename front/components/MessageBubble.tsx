
import React from 'react';
import { Message, MessageStatus } from '../types/chat';
import { useChatStore } from '../store/chatStore';

interface Props {
  message: Message;
}

const MessageBubble: React.FC<Props> = ({ message }) => {
  const currentUser = useChatStore((state) => state.currentUser);
  const isMe = message.senderId === currentUser?.id;

  const getStatusIcon = () => {
    switch (message.status) {
      case MessageStatus.SENDING: return <span className="text-[10px] opacity-50 italic">Sending...</span>;
      case MessageStatus.SENT: return <span>✓</span>;
      case MessageStatus.DELIVERED: return <span>✓✓</span>;
      case MessageStatus.READ: return <span className="text-blue-500">✓✓</span>;
      case MessageStatus.FAILED: return <span className="text-red-500">!</span>;
      default: return null;
    }
  };

  if (message.isDeleted) {
    return (
      <div className={`flex w-full mb-4 ${isMe ? 'justify-end' : 'justify-start'}`}>
        <div className={`max-w-[70%] px-4 py-2 rounded-2xl shadow-sm relative group ${
          isMe ? 'bg-gray-200 text-gray-500 rounded-tr-none' : 'bg-gray-100 text-gray-500 rounded-tl-none border border-gray-200'
        }`}>
          <p className="text-sm leading-relaxed italic">
            {isMe ? 'You deleted this message' : 'This message was deleted'}
          </p>
          
          <div className={`flex items-center justify-end mt-1 space-x-1 ${isMe ? 'text-gray-400' : 'text-gray-400'}`}>
            <span className="text-[10px]">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full mb-4 ${isMe ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[70%] px-4 py-2 rounded-2xl shadow-sm relative group ${
        isMe ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
      }`}>
        <p className="text-sm leading-relaxed whitespace-pre-wrap">
          {message.content}
          {message.isEdited && <span className="text-[10px] opacity-70 ml-1">(edited)</span>}
        </p>
        
        <div className={`flex items-center justify-end mt-1 space-x-1 ${isMe ? 'text-indigo-100' : 'text-gray-400'}`}>
          <span className="text-[10px]">
            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {isMe && <span className="text-[10px] font-bold">{getStatusIcon()}</span>}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
