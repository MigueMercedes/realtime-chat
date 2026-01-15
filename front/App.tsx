import React, { useEffect, useState, useRef } from 'react';
import { useChatStore } from './store/chatStore';
import { chatService } from './services/chat.service';
import { authService } from './src/services/auth.service';
import ConversationList from './components/ConversationList';
import ChatWindow from './components/ChatWindow';
import { useWebSocket } from './hooks/useWebSocket';

const App: React.FC = () => {
  const { setCurrentUser, setConversations, updatePresence } = useChatStore();
  const { sendPresence } = useWebSocket();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [userIdInput, setUserIdInput] = useState('');
  const inactivityTimeoutRef = useRef<number | null>(null);
  const AWAY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes of inactivity

  useEffect(() => {
    const init = async () => {
      try {
        // Check if already authenticated
        if (!authService.isAuthenticated()) {
          setNeedsAuth(true);
          setLoading(false);
          return;
        }

        const { currentUser, conversations, initialMessages, initialPresence } = await chatService.getInitialData();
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

  // Auto-away detection based on user activity
  useEffect(() => {
    if (needsAuth || loading) return;

    const resetAwayTimeout = () => {
      // Clear existing timeout
      if (inactivityTimeoutRef.current) {
        clearTimeout(inactivityTimeoutRef.current);
      }

      // Set user back to online if they were away
      const currentStatus = useChatStore.getState().presence[useChatStore.getState().currentUser?.id || ''];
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
  }, [needsAuth, loading, sendPresence]);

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
        <p className="text-gray-500 font-medium">Connecting to Nexus...</p>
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
