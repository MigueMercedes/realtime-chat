import React, { useState, useEffect } from 'react';
import { useChatStore } from '../store/chatStore';
import { chatService } from '../services/chat.service';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const CreateConversationModal: React.FC<Props> = ({ isOpen, onClose, onSuccess }) => {
  const { currentUser, addConversation, setActiveConversation } = useChatStore();
  const [conversationType, setConversationType] = useState<'direct' | 'group' | null>(null);
  const [participantId, setParticipantId] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupParticipants, setGroupParticipants] = useState<string[]>(['']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleClose = () => {
    if (loading) return;
    setConversationType(null);
    setParticipantId('');
    setGroupName('');
    setGroupParticipants(['']);
    setError(null);
    onClose();
  };

  // Handle ESC key to close modal
  useEffect(() => {
    if (!isOpen || loading) return;

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, loading]);

  if (!isOpen) return null;

  const handleTypeSelect = (type: 'direct' | 'group') => {
    setConversationType(type);
    setError(null);
  };

  const handleAddGroupParticipant = () => {
    setGroupParticipants([...groupParticipants, '']);
  };

  const handleGroupParticipantChange = (index: number, value: string) => {
    const updated = [...groupParticipants];
    updated[index] = value;
    setGroupParticipants(updated);
  };

  const handleRemoveGroupParticipant = (index: number) => {
    if (groupParticipants.length <= 1) return;
    setGroupParticipants(groupParticipants.filter((_, i) => i !== index));
  };

  const validateDirect = (): boolean => {
    if (!participantId.trim()) {
      setError('Please enter a user ID');
      return false;
    }
    if (participantId.trim() === currentUser?.id) {
      setError('You cannot create a conversation with yourself');
      return false;
    }
    return true;
  };

  const validateGroup = (): boolean => {
    if (!groupName.trim()) {
      setError('Group name is required');
      return false;
    }
    const validParticipants = groupParticipants
      .map(p => p.trim())
      .filter(p => p && p !== currentUser?.id);
    
    if (validParticipants.length < 1) {
      setError('At least one other participant is required');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentUser) {
      setError('You must be logged in');
      return;
    }

    if (!conversationType) {
      setError('Please select a conversation type');
      return;
    }

    try {
      setLoading(true);

      if (conversationType === 'direct') {
        if (!validateDirect()) {
          setLoading(false);
          return;
        }

        const conversation = await chatService.createConversation(
          'direct',
          [currentUser.id, participantId.trim()]
        );
        
        addConversation(conversation);
        // Automatically select the new conversation (this will trigger WebSocket join)
        setActiveConversation(conversation.id);
        onSuccess();
        handleClose();
      } else {
        if (!validateGroup()) {
          setLoading(false);
          return;
        }

        const validParticipants = groupParticipants
          .map(p => p.trim())
          .filter(p => p && p !== currentUser.id);
        
        const allParticipants = [currentUser.id, ...validParticipants];

        const conversation = await chatService.createConversation(
          'group',
          allParticipants,
          groupName.trim()
        );
        
        addConversation(conversation);
        // Automatically select the new conversation (this will trigger WebSocket join)
        setActiveConversation(conversation.id);
        onSuccess();
        handleClose();
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to create conversation';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
      onClick={handleClose}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-800">New Conversation</h2>
            <button
              onClick={handleClose}
              disabled={loading}
              className="text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {!conversationType ? (
            <div className="space-y-4">
              <button
                onClick={() => handleTypeSelect('direct')}
                className="w-full p-4 border-2 border-gray-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-all text-left"
              >
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mr-4">
                    <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-800">Direct Message</h3>
                    <p className="text-sm text-gray-500">Start a private conversation</p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleTypeSelect('group')}
                className="w-full p-4 border-2 border-gray-200 rounded-xl hover:border-indigo-500 hover:bg-indigo-50 transition-all text-left"
              >
                <div className="flex items-center">
                  <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mr-4">
                    <svg className="w-6 h-6 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-semibold text-gray-800">Group Chat</h3>
                    <p className="text-sm text-gray-500">Create a group conversation</p>
                  </div>
                </div>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <button
                type="button"
                onClick={() => setConversationType(null)}
                disabled={loading}
                className="text-indigo-600 hover:text-indigo-700 text-sm font-medium disabled:opacity-50"
              >
                ← Back
              </button>

              {conversationType === 'direct' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    User ID
                  </label>
                  <input
                    type="text"
                    value={participantId}
                    onChange={(e) => setParticipantId(e.target.value)}
                    placeholder="Enter user ID (e.g., user_123)"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    disabled={loading}
                    required
                  />
                  <p className="mt-2 text-xs text-gray-500">
                    Enter the User ID of the person you want to message
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Group Name
                    </label>
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      placeholder="Enter group name"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      disabled={loading}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Participants
                    </label>
                    <div className="space-y-2">
                      {groupParticipants.map((participant, index) => (
                        <div key={index} className="flex gap-2">
                          <input
                            type="text"
                            value={participant}
                            onChange={(e) => handleGroupParticipantChange(index, e.target.value)}
                            placeholder={`User ID ${index + 1}`}
                            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            disabled={loading}
                          />
                          {groupParticipants.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveGroupParticipant(index)}
                              disabled={loading}
                              className="px-3 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleAddGroupParticipant}
                        disabled={loading}
                        className="w-full py-2 text-sm text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50"
                      >
                        + Add Participant
                      </button>
                    </div>
                    <p className="mt-2 text-xs text-gray-500">
                      Add at least one other participant (you are automatically included)
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export default CreateConversationModal;

