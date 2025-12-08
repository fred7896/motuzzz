import { useState, useEffect, useCallback } from 'react';
import friendService from '@/services/friend.service';
import FriendList from '@/components/friends/FriendList';
import FriendRequests from '@/components/friends/FriendRequests';
import AddFriend from '@/components/friends/AddFriend';
import type { Friend, FriendRequestsResponse } from '@/types';
import './Friends.less';

type FriendsTab = 'friends' | 'requests' | 'add';

const Friends: React.FC = () => {
  const [activeTab, setActiveTab] = useState<FriendsTab>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequestsResponse>({ incoming: [], outgoing: [] });
  const [isLoadingFriends, setIsLoadingFriends] = useState(true);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchFriends = useCallback(async () => {
    setIsLoadingFriends(true);
    try {
      const friendsList = await friendService.getFriends();
      setFriends(friendsList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load friends');
    } finally {
      setIsLoadingFriends(false);
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    setIsLoadingRequests(true);
    try {
      const requestsData = await friendService.getFriendRequests();
      setRequests(requestsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load requests');
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    fetchFriends();
    fetchRequests();
  }, [fetchFriends, fetchRequests]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const pendingCount = requests.incoming.length;

  return (
    <div className="friends-page">
      <div className="friends-page__header">
        <h1>Friends</h1>
        <p className="friends-page__subtitle">
          Manage your friends, send requests, and connect with other players
        </p>
      </div>

      <div className="friends-page__tabs">
        <button
          className={`friends-tab ${activeTab === 'friends' ? 'friends-tab--active' : ''}`}
          onClick={() => setActiveTab('friends')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span>Friends</span>
          {friends.length > 0 && (
            <span className="friends-tab__count">{friends.length}</span>
          )}
        </button>

        <button
          className={`friends-tab ${activeTab === 'requests' ? 'friends-tab--active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <polyline points="17 11 19 13 23 9" />
          </svg>
          <span>Requests</span>
          {pendingCount > 0 && (
            <span className="friends-tab__badge">{pendingCount}</span>
          )}
        </button>

        <button
          className={`friends-tab ${activeTab === 'add' ? 'friends-tab--active' : ''}`}
          onClick={() => setActiveTab('add')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="8.5" cy="7" r="4" />
            <line x1="20" y1="8" x2="20" y2="14" />
            <line x1="23" y1="11" x2="17" y2="11" />
          </svg>
          <span>Add Friend</span>
        </button>
      </div>

      {error && (
        <div className="friends-page__error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
          <button onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      <div className="friends-page__content">
        {activeTab === 'friends' && (
          <FriendList
            friends={friends}
            isLoading={isLoadingFriends}
            onFriendRemoved={refreshAll}
          />
        )}

        {activeTab === 'requests' && (
          <FriendRequests
            requests={requests}
            isLoading={isLoadingRequests}
            onRequestHandled={refreshAll}
          />
        )}

        {activeTab === 'add' && (
          <AddFriend onFriendAdded={refreshAll} />
        )}
      </div>
    </div>
  );
};

export default Friends;