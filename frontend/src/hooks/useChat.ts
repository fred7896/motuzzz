/**
 * useChat Hook
 * 
 * Custom hook for managing chat functionality via Socket.io.
 * Handles sending messages, typing indicators, and message history.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { getSocket, emitWithAck, isSocketConnected } from '@/services/socket';

// ==========================================
// Types
// ==========================================

/**
 * Chat message structure (aligned with backend FormattedMessage)
 */
export interface ChatMessageData {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  message: string;
  timestamp: string;
}

/**
 * Typing indicator data
 */
interface TypingUser {
  userId: string;
  username: string;
  timestamp: number;
}

/**
 * Socket response structure
 */
interface SocketResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Get messages response
 */
interface GetMessagesResponse {
  messages: ChatMessageData[];
}

/**
 * useChat hook return type
 */
export interface UseChatReturn {
  /** List of messages in the chat */
  messages: ChatMessageData[];
  /** Users currently typing */
  typingUsers: TypingUser[];
  /** Loading state for fetching messages */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Send a message to the chat */
  sendMessage: (message: string) => Promise<boolean>;
  /** Emit typing indicator */
  emitTyping: () => void;
  /** Fetch message history */
  fetchMessages: (limit?: number) => Promise<void>;
  /** Clear error */
  clearError: () => void;
}

// ==========================================
// Constants
// ==========================================

/** Maximum message length */
export const MAX_MESSAGE_LENGTH = 500;

/** Typing indicator timeout (in ms) */
const TYPING_TIMEOUT = 3000;

/** Debounce time for typing indicator (in ms) */
const TYPING_DEBOUNCE = 1000;

// ==========================================
// Hook Implementation
// ==========================================

/**
 * Custom hook for chat functionality
 * 
 * @param gameId - The game ID to connect the chat to
 * @returns Chat state and actions
 * 
 * @example
 * ```tsx
 * const { messages, sendMessage, typingUsers, emitTyping } = useChat(gameId);
 * 
 * // Send a message
 * await sendMessage('Hello!');
 * 
 * // Emit typing on input change
 * emitTyping();
 * ```
 */
export function useChat(gameId: string): UseChatReturn {
  // State
  const [messages, setMessages] = useState<ChatMessageData[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs for cleanup and debouncing
  const lastTypingEmit = useRef<number>(0);
  const typingTimeoutRefs = useRef<Map<string, NodeJS.Timeout>>(new Map());

  /**
   * Handle new message received from socket
   */
  const handleNewMessage = useCallback((data: ChatMessageData) => {
    setMessages((prev) => {
      // Avoid duplicates
      if (prev.some((m) => m.id === data.id)) {
        return prev;
      }
      return [...prev, data];
    });

    // Remove typing indicator for the user who sent the message
    setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
  }, []);

  /**
   * Handle typing indicator received from socket
   */
  const handlePlayerTyping = useCallback((data: { userId: string; username: string }) => {
    const now = Date.now();

    setTypingUsers((prev) => {
      // Update or add typing user
      const existing = prev.find((u) => u.userId === data.userId);
      if (existing) {
        return prev.map((u) =>
          u.userId === data.userId ? { ...u, timestamp: now } : u
        );
      }
      return [...prev, { userId: data.userId, username: data.username, timestamp: now }];
    });

    // Clear existing timeout for this user
    const existingTimeout = typingTimeoutRefs.current.get(data.userId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    // Set new timeout to remove typing indicator
    const timeout = setTimeout(() => {
      setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
      typingTimeoutRefs.current.delete(data.userId);
    }, TYPING_TIMEOUT);

    typingTimeoutRefs.current.set(data.userId, timeout);
  }, []);

  /**
   * Send a message to the chat
   */
  const sendMessage = useCallback(
    async (message: string): Promise<boolean> => {
      // Validate message
      const trimmed = message.trim();
      if (!trimmed) {
        setError('Message cannot be empty');
        return false;
      }

      if (trimmed.length > MAX_MESSAGE_LENGTH) {
        setError(`Message cannot exceed ${MAX_MESSAGE_LENGTH} characters`);
        return false;
      }

      if (!isSocketConnected()) {
        setError('Not connected to server');
        return false;
      }

      try {
        const response = await emitWithAck<SocketResponse>('send_message', {
          gameId,
          message: trimmed,
        });

        if (!response.success) {
          setError(response.error || 'Failed to send message');
          return false;
        }

        return true;
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
        setError(errorMessage);
        return false;
      }
    },
    [gameId]
  );

  /**
   * Emit typing indicator (debounced)
   */
  const emitTyping = useCallback(() => {
    const now = Date.now();
    
    // Debounce typing indicator
    if (now - lastTypingEmit.current < TYPING_DEBOUNCE) {
      return;
    }

    lastTypingEmit.current = now;

    const socket = getSocket();
    if (socket?.connected) {
      socket.emit('typing', { gameId });
    }
  }, [gameId]);

  /**
   * Fetch message history
   */
  const fetchMessages = useCallback(
    async (limit = 50): Promise<void> => {
      if (!isSocketConnected()) {
        setError('Not connected to server');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const response = await emitWithAck<SocketResponse<GetMessagesResponse>>('get_messages', {
          gameId,
          limit,
        });

        if (response.success && response.data) {
          setMessages(response.data.messages);
        } else {
          setError(response.error || 'Failed to fetch messages');
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to fetch messages';
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [gameId]
  );

  /**
   * Clear error
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  /**
   * Setup socket listeners
   */
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    // Listen for new messages
    socket.on('new_message', handleNewMessage);

    // Listen for typing indicators
    socket.on('player_typing', handlePlayerTyping);

    // Fetch initial messages
    if (gameId) {
      fetchMessages();
    }

    // Cleanup
    return () => {
      socket.off('new_message', handleNewMessage);
      socket.off('player_typing', handlePlayerTyping);

      // Clear all typing timeouts
      typingTimeoutRefs.current.forEach((timeout) => clearTimeout(timeout));
      typingTimeoutRefs.current.clear();
    };
  }, [gameId, handleNewMessage, handlePlayerTyping, fetchMessages]);

  /**
   * Clear messages when gameId changes
   */
  useEffect(() => {
    setMessages([]);
    setTypingUsers([]);
    setError(null);
  }, [gameId]);

  return {
    messages,
    typingUsers,
    isLoading,
    error,
    sendMessage,
    emitTyping,
    fetchMessages,
    clearError,
  };
}

export default useChat;