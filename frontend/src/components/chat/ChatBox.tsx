/**
 * ChatBox Component
 * 
 * Main chat component with message list, input field, typing indicator,
 * emoji picker (optional), and character limit indicator.
 */

import React, { useState, useRef, useEffect, useCallback, memo } from 'react';
// TODO: remove unused import
// import { useChat, MAX_MESSAGE_LENGTH, ChatMessageData } from '@/hooks/useChat';
import { useChat, MAX_MESSAGE_LENGTH } from '@/hooks/useChat';
import { useAuthStore } from '@/store/authStore';
import { Message } from './Message';
import './ChatBox.less';

// ==========================================
// Types
// ==========================================

export interface ChatBoxProps {
  /** Game ID for the chat */
  gameId: string;
  /** Optional CSS class name */
  className?: string;
  /** Optional placeholder text */
  placeholder?: string;
  /** Whether to show emoji picker */
  showEmojis?: boolean;
  /** Maximum height for the chat container */
  maxHeight?: string | number;
  /** Whether the chat is collapsed */
  collapsed?: boolean;
  /** Toggle collapse callback */
  onToggleCollapse?: () => void;
}

// ==========================================
// Constants
// ==========================================

/** Common emojis for quick access */
const QUICK_EMOJIS = ['👍', '👎', '😄', '😮', '🎉', '🔥', '💯', '👏', '🤔', '😅'];

// ==========================================
// Sub-components
// ==========================================

interface TypingIndicatorProps {
  usernames: string[];
}

/**
 * Typing indicator component
 */
const TypingIndicator: React.FC<TypingIndicatorProps> = memo(({ usernames }) => {
  if (usernames.length === 0) return null;

  const text = usernames.length === 1
    ? `${usernames[0]} is typing...`
    : usernames.length === 2
    ? `${usernames[0]} and ${usernames[1]} are typing...`
    : `${usernames[0]} and ${usernames.length - 1} others are typing...`;

  return (
    <div className="chat-typing">
      <div className="chat-typing__dots">
        <span className="chat-typing__dot" />
        <span className="chat-typing__dot" />
        <span className="chat-typing__dot" />
      </div>
      <span className="chat-typing__text">{text}</span>
    </div>
  );
});

TypingIndicator.displayName = 'TypingIndicator';

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

/**
 * Simple emoji picker component
 */
const EmojiPicker: React.FC<EmojiPickerProps> = memo(({ onSelect, onClose }) => {
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  return (
    <div className="chat-emoji-picker" ref={pickerRef}>
      {QUICK_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          className="chat-emoji-picker__item"
          onClick={() => onSelect(emoji)}
          aria-label={`Insert ${emoji} emoji`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
});

EmojiPicker.displayName = 'EmojiPicker';

// ==========================================
// Main Component
// ==========================================

/**
 * ChatBox component for game chat
 */
export const ChatBox: React.FC<ChatBoxProps> = ({
  gameId,
  className = '',
  placeholder = 'Type a message...',
  showEmojis = true,
  maxHeight = '400px',
  collapsed = false,
  onToggleCollapse,
}) => {
  // State
  const [inputValue, setInputValue] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Hooks
  const { user } = useAuthStore();
  const {
    messages,
    typingUsers,
    isLoading,
    error,
    sendMessage,
    emitTyping,
    clearError,
  } = useChat(gameId);

  // Character count
  const charCount = inputValue.length;
  const isOverLimit = charCount > MAX_MESSAGE_LENGTH;
  const charCountClass = isOverLimit ? 'chat-input__count--over' : 
    charCount > MAX_MESSAGE_LENGTH * 0.9 ? 'chat-input__count--warning' : '';

  /**
   * Scroll to bottom of messages
   */
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
        block: 'end',
      });
    }
  }, []);

  /**
   * Auto-scroll on new messages
   */
  useEffect(() => {
    // Only auto-scroll if user is near the bottom
    const container = messagesContainerRef.current;
    if (container) {
      const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 100;
      if (isNearBottom) {
        scrollToBottom();
      }
    }
  }, [messages, scrollToBottom]);

  /**
   * Handle input change
   */
  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setInputValue(value);

      // Emit typing indicator
      if (value.length > 0) {
        emitTyping();
      }
    },
    [emitTyping]
  );

  /**
   * Handle message submit
   */
  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      if (isSending || isOverLimit || inputValue.trim().length === 0) {
        return;
      }

      setIsSending(true);
      clearError();

      const success = await sendMessage(inputValue);

      if (success) {
        setInputValue('');
        setShowEmojiPicker(false);
        inputRef.current?.focus();
        // Scroll to bottom after sending
        setTimeout(() => scrollToBottom(), 100);
      }

      setIsSending(false);
    },
    [inputValue, isSending, isOverLimit, sendMessage, clearError, scrollToBottom]
  );

  /**
   * Handle emoji selection
   */
  const handleEmojiSelect = useCallback((emoji: string) => {
    setInputValue((prev) => {
      const newValue = prev + emoji;
      return newValue.slice(0, MAX_MESSAGE_LENGTH);
    });
    setShowEmojiPicker(false);
    inputRef.current?.focus();
  }, []);

  /**
   * Handle key press (Enter to send)
   */
  const handleKeyPress = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit(e);
      }
    },
    [handleSubmit]
  );

  // Get typing usernames (excluding current user)
  const typingUsernames = typingUsers
    .filter((u) => u.userId !== user?.id)
    .map((u) => u.username);

  // Container style
  const containerStyle: React.CSSProperties = {
    maxHeight: collapsed ? '48px' : maxHeight,
  };

  return (
    <div className={`chat-box ${className} ${collapsed ? 'chat-box--collapsed' : ''}`} style={containerStyle}>
      {/* Header */}
      <div className="chat-box__header">
        <h3 className="chat-box__title">
          <svg className="chat-box__icon" viewBox="0 0 24 24" fill="currentColor">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.17L4 17.17V4h16v12z" />
            <path d="M7 9h10v2H7V9zm0-3h10v2H7V6z" />
          </svg>
          Chat
        </h3>
        {onToggleCollapse && (
          <button
            type="button"
            className="chat-box__toggle"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand chat' : 'Collapse chat'}
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              {collapsed ? (
                <path d="M7.41 15.41L12 10.83l4.59 4.58L18 14l-6-6-6 6z" />
              ) : (
                <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6z" />
              )}
            </svg>
          </button>
        )}
      </div>

      {/* Messages */}
      {!collapsed && (
        <>
          <div className="chat-box__messages" ref={messagesContainerRef}>
            {isLoading && (
              <div className="chat-box__loading">
                <div className="chat-box__spinner" />
                <span>Loading messages...</span>
              </div>
            )}

            {!isLoading && messages.length === 0 && (
              <div className="chat-box__empty">
                <p>No messages yet</p>
                <p>Start the conversation!</p>
              </div>
            )}

            {messages.map((msg) => (
              <Message
                key={msg.id}
                message={msg}
                isOwn={msg.userId === user?.id}
                showAvatar={true}
              />
            ))}

            {/* Typing indicator */}
            <TypingIndicator usernames={typingUsernames} />

            {/* Scroll anchor */}
            <div ref={messagesEndRef} />
          </div>

          {/* Error message */}
          {error && (
            <div className="chat-box__error">
              <span>{error}</span>
              <button type="button" onClick={clearError} aria-label="Dismiss error">
                ×
              </button>
            </div>
          )}

          {/* Input area */}
          <form className="chat-box__input-area" onSubmit={handleSubmit}>
            <div className="chat-input">
              {showEmojis && (
                <button
                  type="button"
                  className="chat-input__emoji-btn"
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  aria-label="Toggle emoji picker"
                >
                  😊
                </button>
              )}

              <input
                ref={inputRef}
                type="text"
                className="chat-input__field"
                value={inputValue}
                onChange={handleInputChange}
                onKeyPress={handleKeyPress}
                placeholder={placeholder}
                maxLength={MAX_MESSAGE_LENGTH + 50} // Allow some overflow for UX
                disabled={isSending}
                aria-label="Chat message input"
              />

              <span className={`chat-input__count ${charCountClass}`}>
                {charCount}/{MAX_MESSAGE_LENGTH}
              </span>

              <button
                type="submit"
                className="chat-input__send-btn"
                disabled={isSending || isOverLimit || inputValue.trim().length === 0}
                aria-label="Send message"
              >
                {isSending ? (
                  <div className="chat-input__spinner" />
                ) : (
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
                  </svg>
                )}
              </button>
            </div>

            {/* Emoji picker */}
            {showEmojiPicker && (
              <EmojiPicker
                onSelect={handleEmojiSelect}
                onClose={() => setShowEmojiPicker(false)}
              />
            )}
          </form>
        </>
      )}
    </div>
  );
};

ChatBox.displayName = 'ChatBox';

export default ChatBox;