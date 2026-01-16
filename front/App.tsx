import React, { useEffect, useState, useRef } from 'react';
import { useChatStore } from './store/chatStore';
import { chatService } from './services/chat.service';
import { authService } from './src/services/auth.service';
import ConversationList from './components/ConversationList';
import ChatWindow from './components/ChatWindow';

const App: React.FC = () => {
  const { setCurrentUser, setConversations, updatePresence } = useChatStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [userIdInput, setUserIdInput] = useState('');

  useEffect(() => {
    const init = async () => {
      try {
        // Check if already authenticated
        if (!authService.isAuthenticated()) {
          setNeedsAuth(true);
          setLoading(false);
          return;
        }

        const { currentUser, conversations, initialMessages, initialPresence, initialReadReceipts } = await chatService.getInitialData();
        setCurrentUser(currentUser);
        setConversations(conversations);
        
        // Populate initial messages into store
        Object.entries(initialMessages).forEach(([convId, msgs]) => {
           useChatStore.setState((state) => ({
             messages: { ...state.messages, [convId]: msgs }
           }));
        });

        // Initialize presence in store
        Object.entries(initialPresence).forEach(([userId, status]) => {
          updatePresence(userId, status);
        });

        // Initialize read receipts
        const { initializeReadReceipts } = useChatStore.getState();
        initializeReadReceipts(initialReadReceipts);
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to initialize app';
        console.error('Failed to initialize app', err);
        
        if (errorMessage.includes('Authentication') || errorMessage.includes('Not authenticated')) {
          authService.logout();
          setNeedsAuth(true);
        } else {
          setError(errorMessage);
        }
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [setCurrentUser, setConversations, updatePresence]);


  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userIdInput.trim()) return;

    setLoading(true);
    setError(null);

    try {
      await authService.login(userIdInput.trim());
      setNeedsAuth(false);
      
      // Reload app data
      const { currentUser, conversations, initialMessages, initialPresence } = await chatService.getInitialData();
      setCurrentUser(currentUser);
      setConversations(conversations);
      
      Object.entries(initialMessages).forEach(([convId, msgs]) => {
        useChatStore.setState((state) => ({
          messages: { ...state.messages, [convId]: msgs }
        }));
      });

      // Initialize presence in store
      Object.entries(initialPresence).forEach(([userId, status]) => {
        updatePresence(userId, status);
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Login failed';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (needsAuth) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-3xl shadow-lg max-w-md w-full">
          <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Login</h2>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="userId" className="block text-sm font-medium text-gray-700 mb-2">
                User ID
              </label>
              <input
                id="userId"
                type="text"
                value={userIdInput}
                onChange={(e) => setUserIdInput(e.target.value)}
                placeholder="Enter your user ID"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                required
              />
              <p className="mt-2 text-xs text-gray-500">
                For this test, enter any user ID (e.g., "user_123")
              </p>
            </div>
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={loading || !userIdInput.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-lg transition-colors"
            >
              {loading ? 'Logging in...' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-4"></div>
        <p className="text-gray-500 font-medium">Connecting...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="bg-white p-8 rounded-3xl shadow-lg max-w-md w-full">
          <div className="text-red-600 mb-4">
            <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2 text-center">Error</h2>
          <p className="text-gray-600 text-center mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-gray-100 p-0 sm:p-4 md:p-8">
      <div className="flex h-full w-full max-w-6xl mx-auto rounded-3xl overflow-hidden shadow-2xl shadow-indigo-100 bg-white">
        <ConversationList />
        <ChatWindow />
      </div>
    </div>
  );
};

export default App;
