/**
 * Chat Components
 * 
 * Export all chat-related components and hooks.
 */

// Components
export { ChatBox } from './ChatBox';
export type { ChatBoxProps } from './ChatBox';

export { Message } from './Message';
export type { MessageProps } from './Message';

// Re-export hook for convenience
export { useChat, MAX_MESSAGE_LENGTH } from '@/hooks/useChat';
export type { ChatMessageData, UseChatReturn } from '@/hooks/useChat';