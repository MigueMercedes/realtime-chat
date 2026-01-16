
import React, { useState, useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import { Message } from '../types/chat';

interface Props {
  onSendMessage: (content: string, replyToId?: string) => void;
  onTyping: (isTyping: boolean) => void;
}

export interface MessageInputRef {
  focus: () => void;
}

const MessageInput = forwardRef<MessageInputRef, Props>(({ onSendMessage, onTyping }, ref) => {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const typingTimeoutRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => {
      textareaRef.current?.focus();
    },
  }));

  // Listen for reply events from MessageBubble
  useEffect(() => {
    const handleReply = (e: CustomEvent<Message>) => {
      setReplyTo(e.detail);
      textareaRef.current?.focus();
    };

    window.addEventListener('message-reply' as any, handleReply as EventListener);
    return () => {
      window.removeEventListener('message-reply' as any, handleReply as EventListener);
    };
  }, []);

  // Listen for data attributes set by ChatWindow
  useEffect(() => {
    const checkReply = () => {
      if (textareaRef.current) {
        const replyToId = textareaRef.current.dataset.replyToId;
        const replyContent = textareaRef.current.dataset.replyContent;
        if (replyToId && replyContent && !replyTo) {
          setReplyTo({
            id: replyToId,
            conversationId: '',
            senderId: '',
            content: replyContent,
            timestamp: '',
            status: 'sent' as any,
          });
          delete textareaRef.current.dataset.replyToId;
          delete textareaRef.current.dataset.replyContent;
        }
      }
    };

    const interval = setInterval(checkReply, 100);
    return () => clearInterval(interval);
  }, [replyTo]);

  const handleSend = () => {
    if (!text.trim()) return;
    onSendMessage(text, replyTo?.id);
    setText('');
    setReplyTo(null);
    onTyping(false);
  };

  const handleCancelReply = () => {
    setReplyTo(null);
  };

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    
    // Typing logic
    onTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    
    typingTimeoutRef.current = window.setTimeout(() => {
      onTyping(false);
    }, 3000);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="p-4 bg-white border-t border-gray-100">
      {replyTo && (
        <div className="mb-2 px-3 py-2 bg-indigo-50 border-l-4 border-indigo-500 rounded-lg flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-indigo-700 mb-1">Replying to:</div>
            <div className="text-sm text-gray-700 truncate">{replyTo.content}</div>
          </div>
          <button
            onClick={handleCancelReply}
            className="ml-2 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      )}
      <div className="flex items-end space-x-2">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          rows={1}
          className="flex-1 bg-gray-50 border-none focus:ring-2 focus:ring-indigo-500 rounded-xl px-4 py-2 resize-none max-h-32 text-sm transition-all"
          style={{ height: 'auto' }}
        />
        <button
          onClick={handleSend}
          disabled={!text.trim()}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white p-2.5 rounded-xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transform rotate-90" viewBox="0 0 20 20" fill="currentColor">
            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
          </svg>
        </button>
      </div>
    </div>
  );
});

MessageInput.displayName = 'MessageInput';

export default MessageInput;
