import { useState, useCallback } from 'react';
import friendService from '@/services/friend.service';
import type { Friend } from '@/types';
import './FriendList.less';

interface FriendListProps {
  friends: Friend[];
  isLoading: boolean;
  onFriendRemoved?: () => void;
}

const FriendList: React.FC<FriendListProps> = ({ friends, isLoading, onFriendRemoved }) => {
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRemoveFriend = useCallback(async (friend: Friend) => {
    if (!confirm(`Are you sure you want to remove ${friend.username} from your friends?`)) {
      return;
    }

    setRemovingId(friend.friendshipId);
    setError(null);

    try {
      await friendService.removeFriendship(friend.friendshipId);
      if (onFriendRemoved) {
        onFriendRemoved();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove friend');
    } finally {
      setRemovingId(null);
    }
  }, [onFriendRemoved]);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <div className="friend-list friend-list--loading">
        <div className="friend-list__spinner" />
        <p>Loading friends...</p>
      </div>
    );
  }

  if (friends.length === 0) {
    return (
      <div className="friend-list friend-list--empty">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <h3>No Friends Yet</h3>
        <p>Start by searching for users and sending friend requests!</p>
      </div>
    );
  }

  return (
    <div className="friend-list">
      {error && (
        <div className="friend-list__error">
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="friend-list__header">
        <h3>Friends ({friends.length})</h3>
      </div>

      <div className="friend-list__items">
        {friends.map(friend => (
          <div key={friend.id} className="friend-item">
            <div className="friend-item__avatar">
              {friend.avatarUrl ? (
                <img src={friend.avatarUrl} alt={friend.username} />
              ) : (
                <div className="avatar-placeholder">
                  {friend.username.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="online-indicator" />
            </div>
            
            <div className="friend-item__info">
              <span className="friend-item__username">{friend.username}</span>
              <div className="friend-item__details">
                <span className="friend-item__elo">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  {friend.eloRating}
                </span>
                <span className="friend-item__date">
                  Friend since {formatDate(friend.createdAt)}
                </span>
              </div>
            </div>

            <div className="friend-item__actions">
              <button 
                className="action-btn action-btn--invite"
                title="Invite to game"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </button>
              <button 
                className="action-btn action-btn--message"
                title="Send message"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </button>
              <button 
                className="action-btn action-btn--remove"
                title="Remove friend"
                onClick={() => handleRemoveFriend(friend)}
                disabled={removingId === friend.friendshipId}
              >
                {removingId === friend.friendshipId ? (
                  <span className="btn-spinner" />
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="8.5" cy="7" r="4" />
                    <line x1="18" y1="8" x2="23" y2="13" />
                    <line x1="23" y1="8" x2="18" y2="13" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default FriendList;