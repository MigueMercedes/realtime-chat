
import React, { useState, useRef } from 'react';
import { Message, MessageStatus } from '../types/chat';
import { useChatStore } from '../store/chatStore';
import MessageContextMenu from './MessageContextMenu';
import EditMessageModal from './EditMessageModal';
import { chatService } from '../services/chat.service';
import Avatar from './Avatar';

interface Props {
  message: Message;
  onReply?: (message: Message) => void;
}

const MessageBubble: React.FC<Props> = ({ message, onReply }) => {
  const currentUser = useChatStore((state) => state.currentUser);
  const { editMessage, deleteMessage, readReceipts, conversations } = useChatStore();
  const isMe = message.senderId === currentUser?.id;
  const [showContextMenu, setShowContextMenu] = useState(false);
  const [contextMenuPosition, setContextMenuPosition] = useState({ x: 0, y: 0 });
  const [showEditModal, setShowEditModal] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);

  // Get read receipts for this message
  const messageReadReceipts = readReceipts[message.id] || new Set();
  const readByUsers = Array.from(messageReadReceipts)
    .map(userId => {
      const conv = conversations.find(c => c.id === message.conversationId);
      return conv?.participants.find(p => p.id === userId);
    })
    .filter((user): user is NonNullable<typeof user> => user !== undefined && user.id !== currentUser?.id);

  // Determine if message is read (has read receipts)
  // For our own messages, check if any other participant has read it
  const isRead = isMe && readByUsers.length > 0;
  // Use message status, but if it's our message and has read receipts, show as READ
  const effectiveStatus = (isMe && isRead) ? MessageStatus.READ : message.status;

  const getStatusIcon = () => {
    switch (effectiveStatus) {
      case MessageStatus.SENDING: return <span className="text-[10px] opacity-50 italic">Sending...</span>;
      case MessageStatus.SENT: return <span>✓</span>;
      case MessageStatus.DELIVERED: return <span>✓✓</span>;
      case MessageStatus.READ: return <span className="text-blue-500">✓✓</span>;
      case MessageStatus.FAILED: return <span className="text-red-500">!</span>;
      default: return null;
    }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenuPosition({ x: e.clientX, y: e.clientY });
    setShowContextMenu(true);
  };

  const handleEdit = async (messageId: string, newContent: string) => {
    try {
      await chatService.updateMessage(messageId, newContent);
      editMessage(messageId, message.conversationId, newContent);
    } catch (error) {
      throw error;
    }
  };

  const handleDelete = async () => {
    if (window.confirm('Are you sure you want to delete this message?')) {
      try {
        await chatService.deleteMessage(message.id);
        deleteMessage(message.id, message.conversationId);
      } catch (error) {
        console.error('Failed to delete message:', error);
        alert('Failed to delete message. Please try again.');
      }
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
  };

  const handleReply = () => {
    if (onReply) {
      onReply(message);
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
    <>
      <div
        ref={bubbleRef}
        className={`flex w-full mb-4 ${isMe ? 'justify-end' : 'justify-start'}`}
        onContextMenu={handleContextMenu}
      >
        <div className={`max-w-[70%] px-4 py-2 rounded-2xl shadow-sm relative group ${
          isMe ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white text-gray-800 rounded-tl-none border border-gray-100'
        }`}>
          {message.replyToId && (
            <div className={`text-xs mb-1 pb-1 border-l-2 pl-2 ${
              isMe ? 'border-indigo-300 text-indigo-100' : 'border-gray-300 text-gray-500'
            }`}>
              Replying to a message
            </div>
          )}
          <p className="text-sm leading-relaxed whitespace-pre-wrap">
            {message.content}
            {message.isEdited && <span className="text-[10px] opacity-70 ml-1">(edited)</span>}
          </p>
          
          <div className={`flex items-center justify-end mt-1 space-x-1 ${isMe ? 'text-indigo-100' : 'text-gray-400'}`}>
            <span className="text-[10px]">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
            {isMe && <span className="text-[10px] font-bold">{getStatusIcon()}</span>}
            {isMe && readByUsers.length > 0 && (
              <div className="flex items-center space-x-1 ml-2" title={`Read by ${readByUsers.map(u => u.name).join(', ')}`}>
                {readByUsers.slice(0, 3).map(user => (
                  <Avatar
                    key={user.id}
                    name={user.name}
                    avatar={user.avatar}
                    size="sm"
                    className="border border-white"
                  />
                ))}
                {readByUsers.length > 3 && (
                  <span className="text-[10px]">+{readByUsers.length - 3}</span>
                )}
              </div>
            )}
          </div>

          {/* Options button (hover) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              const rect = bubbleRef.current?.getBoundingClientRect();
              if (rect) {
                setContextMenuPosition({ x: rect.right - 150, y: rect.top });
                setShowContextMenu(true);
              }
            }}
            className={`absolute top-2 ${isMe ? 'left-2' : 'right-2'} opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded ${
              isMe ? 'hover:bg-indigo-700' : 'hover:bg-gray-100'
            }`}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
            </svg>
          </button>
        </div>
      </div>

      {showContextMenu && (
        <MessageContextMenu
          message={message}
          isOwnMessage={isMe}
          onEdit={() => setShowEditModal(true)}
          onDelete={handleDelete}
          onReply={handleReply}
          onCopy={handleCopy}
          position={contextMenuPosition}
          onClose={() => setShowContextMenu(false)}
        />
      )}

      {showEditModal && (
        <EditMessageModal
          isOpen={showEditModal}
          message={message}
          onClose={() => setShowEditModal(false)}
          onSave={handleEdit}
        />
      )}
    </>
  );
};

export default MessageBubble;
