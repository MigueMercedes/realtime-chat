
import React, { useState } from 'react';
import { useChatStore } from '../store/chatStore';
import PresenceIndicator from './PresenceIndicator';
import CreateConversationModal from './CreateConversationModal';
import Avatar from './Avatar';

const ConversationList: React.FC = () => {
  const { conversations, activeConversationId, setActiveConversation, presence, currentUser } = useChatStore();
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200 w-80">
      <div className="p-6 border-b border-gray-100 flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800">Messages</h2>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="text-indigo-600 hover:bg-indigo-50 p-2 rounded-full transition-colors"
          title="New conversation"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {conversations.map((conv) => {
          const isActive = conv.id === activeConversationId;
          // For direct conversations, show the other participant. For groups, show group name
          const isGroup = conv.name !== undefined;
          const otherParticipant = conv.participants.find(p => p.id !== currentUser?.id) || conv.participants[0];
          const status = otherParticipant ? (presence[otherParticipant.id] || otherParticipant.status) : 'offline';

          return (
            <div
              key={conv.id}
              onClick={() => setActiveConversation(conv.id)}
              className={`flex items-center p-4 cursor-pointer transition-all border-l-4 ${
                isActive ? 'bg-indigo-50 border-indigo-500' : 'hover:bg-gray-50 border-transparent'
              }`}
            >
              <div className="relative flex-shrink-0">
                {isGroup ? (
                  <div className="w-12 h-12 rounded-full bg-indigo-100 flex items-center justify-center border-2 border-white shadow-sm">
                    <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                ) : (
                  <>
                    <Avatar 
                      name={otherParticipant?.name || 'Unknown'} 
                      avatar={otherParticipant?.avatar} 
                      size="lg"
                      className="border-2 border-white shadow-sm"
                    />
                    {otherParticipant && (
                      <div className="absolute bottom-0 right-0">
                        <PresenceIndicator status={status} size="sm" />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="ml-4 flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h3 className={`text-sm font-semibold truncate ${isActive ? 'text-indigo-900' : 'text-gray-900'}`}>
                    {conv.name || otherParticipant.name}
                  </h3>
                  <span className="text-[10px] text-gray-400">
                    {conv.lastMessage ? new Date(conv.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-gray-500 truncate mr-2">
                    {conv.lastMessage?.content || 'No messages yet'}
                  </p>
                  {conv.unreadCount > 0 && (
                    <span className="bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                      {conv.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <CreateConversationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          // Modal will close automatically after success
        }}
      />
    </div>
  );
};

export default ConversationList;
