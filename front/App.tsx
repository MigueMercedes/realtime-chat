
import React, { useEffect, useState } from 'react';
import { useChatStore } from './store/chatStore';
import { chatService } from './services/chat.service';
import ConversationList from './components/ConversationList';
import ChatWindow from './components/ChatWindow';

const App: React.FC = () => {
  const { setCurrentUser, setConversations } = useChatStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        const { currentUser, conversations, initialMessages } = await chatService.getInitialData();
        setCurrentUser(currentUser);
        setConversations(conversations);
        
        // Populate initial messages into store
        Object.entries(initialMessages).forEach(([convId, msgs]) => {
           // Direct update logic simplified for init
           useChatStore.setState((state) => ({
             messages: { ...state.messages, [convId]: msgs }
           }));
        });
      } catch (err) {
        console.error('Failed to initialize app', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [setCurrentUser, setConversations]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mb-4"></div>
        <p className="text-gray-500 font-medium">Connecting to Nexus...</p>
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
