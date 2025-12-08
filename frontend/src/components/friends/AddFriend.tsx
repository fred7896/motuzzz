import { useState, useCallback, useEffect } from 'react';
import friendService from '@/services/friend.service';
import type { UserSearchResult, FriendshipStatus } from '@/types';
import './AddFriend.less';

interface AddFriendProps {
  onFriendAdded?: () => void;
}

const AddFriend: React.FC<AddFriendProps> = ({ onFriendAdded }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingUserId, setLoadingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Debounced search
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const results = await friendService.searchUsers(searchQuery.trim());
        setSearchResults(results);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed');
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const handleAddFriend = useCallback(async (user: UserSearchResult) => {
    setLoadingUserId(user.id);
    setError(null);
    setSuccessMessage(null);

    try {
      await friendService.addFriend(user.username);
      setSuccessMessage(`Friend request sent to ${user.username}!`);
      
      // Update the local state to reflect the new status
      setSearchResults(prev => 
        prev.map(u => 
          u.id === user.id 
            ? { ...u, friendshipStatus: 'pending' as FriendshipStatus }
            : u
        )
      );
      
      if (onFriendAdded) {
        onFriendAdded();
      }

      // Clear success message after 3 seconds
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send friend request');
    } finally {
      setLoadingUserId(null);
    }
  }, [onFriendAdded]);

  const getStatusLabel = (status: FriendshipStatus | null): string => {
    switch (status) {
      case 'accepted':
        return 'Friend';
      case 'pending':
        return 'Pending';
      default:
        return '';
    }
  };

  const getStatusClass = (status: FriendshipStatus | null): string => {
    switch (status) {
      case 'accepted':
        return 'status-friend';
      case 'pending':
        return 'status-pending';
      default:
        return '';
    }
  };

  return (
    <div className="add-friend">
      <div className="add-friend__header">
        <h3>Add Friend</h3>
        <p className="add-friend__subtitle">Search for users by username</p>
      </div>

      <div className="add-friend__search">
        <div className="search-input-wrapper">
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <path d="M21 21l-4.35-4.35" />
          </svg>
          <input
            type="text"
            className="search-input"
            placeholder="Search username..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {isSearching && <div className="search-spinner" />}
        </div>
      </div>

      {error && (
        <div className="add-friend__error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="15" y1="9" x2="9" y2="15" />
            <line x1="9" y1="9" x2="15" y2="15" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="add-friend__success">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <span>{successMessage}</span>
        </div>
      )}

      <div className="add-friend__results">
        {searchQuery.trim().length >= 2 && !isSearching && searchResults.length === 0 && (
          <div className="add-friend__empty">
            <p>No users found matching "{searchQuery}"</p>
          </div>
        )}

        {searchResults.map(user => (
          <div key={user.id} className="user-result">
            <div className="user-result__avatar">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt={user.username} />
              ) : (
                <div className="avatar-placeholder">
                  {user.username.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="user-result__info">
              <span className="user-result__username">{user.username}</span>
              <span className="user-result__elo">ELO: {user.eloRating}</span>
            </div>
            <div className="user-result__action">
              {user.friendshipStatus ? (
                <span className={`status-badge ${getStatusClass(user.friendshipStatus)}`}>
                  {getStatusLabel(user.friendshipStatus)}
                </span>
              ) : (
                <button
                  className="add-friend-btn"
                  onClick={() => handleAddFriend(user)}
                  disabled={loadingUserId === user.id}
                >
                  {loadingUserId === user.id ? (
                    <span className="btn-spinner" />
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                        <circle cx="8.5" cy="7" r="4" />
                        <line x1="20" y1="8" x2="20" y2="14" />
                        <line x1="23" y1="11" x2="17" y2="11" />
                      </svg>
                      Add
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AddFriend;