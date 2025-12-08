/**
 * Message Component
 * 
 * Displays a single chat message with avatar, username, content, and timestamp.
 * Supports own message highlighting and animations.
 */

import React, { memo } from 'react';
import { ChatMessageData } from '@/hooks/useChat';
import './Message.less';

// ==========================================
// Types
// ==========================================

export interface MessageProps {
  /** The message data to display */
  message: ChatMessageData;
  /** Whether this message is from the current user */
  isOwn?: boolean;
  /** Whether to show the avatar */
  showAvatar?: boolean;
}

// ==========================================
// Helper Functions
// ==========================================

/**
 * Format timestamp for display
 */
function formatMessageTime(timestamp: string): string {
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    // Less than 1 minute
    if (diffMins < 1) {
      return 'now';
    }

    // Less than 60 minutes
    if (diffMins < 60) {
      return `${diffMins}m ago`;
    }

    // Less than 24 hours
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) {
      return `${diffHours}h ago`;
    }

    // Show date for older messages
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

/**
 * Get initials from username for avatar fallback
 */
function getInitials(username: string): string {
  return username
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Generate consistent color from username
 */
function getAvatarColor(username: string): string {
  const colors = [
    '#6aaa64', // green
    '#c9b458', // yellow
    '#5bc0de', // blue
    '#f0ad4e', // orange
    '#d9534f', // red
    '#9b59b6', // purple
    '#1abc9c', // teal
    '#e91e63', // pink
  ];

  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }

  return colors[Math.abs(hash) % colors.length];
}

// ==========================================
// Component
// ==========================================

/**
 * Message component for chat
 */
export const Message: React.FC<MessageProps> = memo(({
  message,
  isOwn = false,
  showAvatar = true,
}) => {
  const { username, avatarUrl, message: content, timestamp } = message;
  const initials = getInitials(username);
  const avatarColor = getAvatarColor(username);
  const formattedTime = formatMessageTime(timestamp);

  return (
    <div className={`chat-message ${isOwn ? 'chat-message--own' : ''}`}>
      {showAvatar && (
        <div className="chat-message__avatar-wrapper">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={`${username}'s avatar`}
              className="chat-message__avatar"
              loading="lazy"
            />
          ) : (
            <div
              className="chat-message__avatar chat-message__avatar--fallback"
              style={{ backgroundColor: avatarColor }}
            >
              {initials}
            </div>
          )}
        </div>
      )}

      <div className="chat-message__content">
        <div className="chat-message__header">
          <span className="chat-message__username">{username}</span>
          <span className="chat-message__time">{formattedTime}</span>
        </div>
        
        <div className="chat-message__bubble">
          <p className="chat-message__text">{content}</p>
        </div>
      </div>
    </div>
  );
});

Message.displayName = 'Message';

export default Message;