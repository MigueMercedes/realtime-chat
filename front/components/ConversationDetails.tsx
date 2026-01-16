import React, { useState, useEffect } from 'react';
import { useChatStore } from '../store/chatStore';
import { chatService } from '../services/chat.service';
import { Conversation, User } from '../types/chat';
import PresenceIndicator from './PresenceIndicator';
import AddParticipantModal from './AddParticipantModal';
import Avatar from './Avatar';

interface Props {
  conversationId: string;
  onClose: () => void;
}

const ConversationDetails: React.FC<Props> = ({ conversationId, onClose }) => {
  const { currentUser, conversations, setConversations } = useChatStore();
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAddParticipant, setShowAddParticipant] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const loadConversation = async () => {
      try {
        setLoading(true);
        const conv = await chatService.getConversationById(conversationId);
        setConversation(conv);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load conversation';
        setError(errorMessage);
      } finally {
        setLoading(false);
      }
    };

    loadConversation();
  }, [conversationId]);

  const handleRemoveParticipant = async (userId: string) => {
    if (!window.confirm('Are you sure you want to remove this participant?')) {
      return;
    }

    try {
      await chatService.removeParticipant(conversationId, userId);
      // Reload conversation
      const conv = await chatService.getConversationById(conversationId);
      setConversation(conv);
      
      // Update in conversations list
      const updatedConvs = conversations.map(c => 
        c.id === conversationId ? conv : c
      );
      setConversations(updatedConvs);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to remove participant';
      alert(errorMessage);
    }
  };

  const handleParticipantAdded = async () => {
    // Reload conversation
    const conv = await chatService.getConversationById(conversationId);
    setConversation(conv);
    
    // Update in conversations list
    const updatedConvs = conversations.map(c => 
      c.id === conversationId ? conv : c
    );
    setConversations(updatedConvs);
  };

  const handleEditName = () => {
    if (conversation) {
      setEditedName(conversation.name || '');
      setIsEditingName(true);
    }
  };

  const handleSaveName = async () => {
    if (!editedName.trim()) {
      alert('Group name cannot be empty');
      return;
    }

    try {
      await chatService.updateConversation(conversationId, editedName.trim());
      setIsEditingName(false);
      // Reload conversation to get updated data
      const conv = await chatService.getConversationById(conversationId);
      setConversation(conv);
      
      // Update in conversations list
      const updatedConvs = conversations.map(c => 
        c.id === conversationId ? conv : c
      );
      setConversations(updatedConvs);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update group name';
      alert(errorMessage);
    }
  };

  const handleCancelEditName = () => {
    setIsEditingName(false);
    setEditedName('');
  };

  const handleDeleteGroup = async () => {
    if (!window.confirm('Are you sure you want to delete this group? This action cannot be undone.')) {
      return;
    }

    setIsDeleting(true);
    try {
      await chatService.deleteConversation(conversationId);
      onClose(); // Close the modal
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete group';
      alert(errorMessage);
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl shadow-2xl p-6">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-600 mx-auto"></div>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
          <div className="p-6">
            <div className="text-red-600 mb-4">
              <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-800 mb-2 text-center">Error</h2>
            <p className="text-gray-600 text-center mb-6">{error || 'Conversation not found'}</p>
            <button
              onClick={onClose}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isGroup = conversation.name !== undefined;
  const currentUserParticipant = conversation.participants.find(p => p.id === currentUser?.id);
  const canManageParticipants = currentUserParticipant?.role === 'owner' || currentUserParticipant?.role === 'admin';

  return (
    <>
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              {isEditingName ? (
                <div className="flex-1 flex items-center space-x-2">
                  <input
                    type="text"
                    value={editedName}
                    onChange={(e) => setEditedName(e.target.value)}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveName();
                      if (e.key === 'Escape') handleCancelEditName();
                    }}
                  />
                  <button
                    onClick={handleSaveName}
                    className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                  >
                    Save
                  </button>
                  <button
                    onClick={handleCancelEditName}
                    className="px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <h2 className="text-2xl font-bold text-gray-800">
                  {isGroup ? conversation.name : 'Conversation Details'}
                </h2>
              )}
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="space-y-6">
              {isGroup && currentUserParticipant?.role === 'owner' && !isEditingName && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleEditName}
                    className="px-4 py-2 text-sm text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors flex items-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    <span>Edit Group Name</span>
                  </button>
                </div>
              )}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 uppercase tracking-wider">
                  Participants ({conversation.participants.length})
                </h3>
                <div className="space-y-2">
                  {conversation.participants.map((participant) => (
                    <div
                      key={participant.id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <Avatar
                            name={participant.name}
                            avatar={participant.avatar}
                            size="md"
                          />
                          <div className="absolute bottom-0 right-0">
                            <PresenceIndicator status={participant.status} size="sm" />
                          </div>
                        </div>
                        <div>
                          <div className="font-medium text-gray-800">
                            {participant.name}
                            {participant.id === currentUser?.id && (
                              <span className="ml-2 text-xs text-gray-500">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 capitalize">{participant.role}</div>
                        </div>
                      </div>
                      {canManageParticipants &&
                        participant.id !== currentUser?.id &&
                        participant.role !== 'owner' && (
                          <button
                            onClick={() => handleRemoveParticipant(participant.id)}
                            className="text-red-600 hover:text-red-700 p-2 rounded-lg hover:bg-red-50 transition-colors"
                            title="Remove participant"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        )}
                    </div>
                  ))}
                </div>
              </div>

              {isGroup && canManageParticipants && (
                <div className="space-y-3">
                  <button
                    onClick={() => setShowAddParticipant(true)}
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors flex items-center justify-center space-x-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Add Participant</span>
                  </button>
                </div>
              )}

              {isGroup && currentUserParticipant?.role === 'owner' && (
                <div className="pt-4 border-t border-gray-200">
                  <button
                    onClick={handleDeleteGroup}
                    disabled={isDeleting}
                    className="w-full px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center justify-center space-x-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isDeleting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white"></div>
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                        <span>Delete Group</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {showAddParticipant && (
        <AddParticipantModal
          isOpen={showAddParticipant}
          conversationId={conversationId}
          onClose={() => setShowAddParticipant(false)}
          onSuccess={handleParticipantAdded}
        />
      )}
    </>
  );
};

export default ConversationDetails;
