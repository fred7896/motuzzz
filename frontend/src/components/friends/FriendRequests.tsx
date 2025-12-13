import { useState, useCallback } from 'react';
import friendService from '@/services/friend.service';
import type { FriendRequest, FriendRequestsResponse } from '@/types';
import './FriendRequests.less';

interface FriendRequestsProps {
  requests: FriendRequestsResponse;
  isLoading: boolean;
  onRequestHandled?: () => void;
}

const FriendRequests: React.FC<FriendRequestsProps> = ({ 
  requests, 
  isLoading, 
  onRequestHandled 
}) => {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'incoming' | 'outgoing'>('incoming');

  const handleAccept = useCallback(async (request: FriendRequest) => {
    setProcessingId(request.friendshipId);
    setError(null);

    try {
      await friendService.acceptFriendRequest(request.friendshipId);
      if (onRequestHandled) {
        onRequestHandled();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to accept request');
    } finally {
      setProcessingId(null);
    }
  }, [onRequestHandled]);

  const handleReject = useCallback(async (request: FriendRequest) => {
    setProcessingId(request.friendshipId);
    setError(null);

    try {
      await friendService.removeFriendship(request.friendshipId);
      if (onRequestHandled) {
        onRequestHandled();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reject request');
    } finally {
      setProcessingId(null);
    }
  }, [onRequestHandled]);

  const handleCancel = useCallback(async (request: FriendRequest) => {
    setProcessingId(request.friendshipId);
    setError(null);

    try {
      await friendService.removeFriendship(request.friendshipId);
      if (onRequestHandled) {
        onRequestHandled();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel request');
    } finally {
      setProcessingId(null);
    }
  }, [onRequestHandled]);

  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  // TODO: remove unused variable
  // const totalRequests = requests.incoming.length + requests.outgoing.length;

  if (isLoading) {
    return (
      <div className="friend-requests friend-requests--loading">
        <div className="friend-requests__spinner" />
        <p>Loading requests...</p>
      </div>
    );
  }

  return (
    <div className="friend-requests">
      {error && (
        <div className="friend-requests__error">
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <div className="friend-requests__tabs">
        <button
          className={`tab ${activeTab === 'incoming' ? 'tab--active' : ''}`}
          onClick={() => setActiveTab('incoming')}
        >
          Incoming
          {requests.incoming.length > 0 && (
            <span className="tab__badge">{requests.incoming.length}</span>
          )}
        </button>
        <button
          className={`tab ${activeTab === 'outgoing' ? 'tab--active' : ''}`}
          onClick={() => setActiveTab('outgoing')}
        >
          Outgoing
          {requests.outgoing.length > 0 && (
            <span className="tab__badge tab__badge--secondary">{requests.outgoing.length}</span>
          )}
        </button>
      </div>

      <div className="friend-requests__content">
        {activeTab === 'incoming' && (
          <>
            {requests.incoming.length === 0 ? (
              <div className="friend-requests__empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <polyline points="17 11 19 13 23 9" />
                </svg>
                <p>No incoming requests</p>
              </div>
            ) : (
              <div className="request-list">
                {requests.incoming.map(request => (
                  <div key={request.friendshipId} className="request-item">
                    <div className="request-item__avatar">
                      {request.avatarUrl ? (
                        <img src={request.avatarUrl} alt={request.username} />
                      ) : (
                        <div className="avatar-placeholder">
                          {request.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="request-item__info">
                      <span className="request-item__username">{request.username}</span>
                      <span className="request-item__meta">
                        ELO: {request.eloRating} • {formatTimeAgo(request.createdAt)}
                      </span>
                    </div>
                    <div className="request-item__actions">
                      <button
                        className="request-btn request-btn--accept"
                        onClick={() => handleAccept(request)}
                        disabled={processingId === request.friendshipId}
                        title="Accept"
                      >
                        {processingId === request.friendshipId ? (
                          <span className="btn-spinner" />
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                      <button
                        className="request-btn request-btn--reject"
                        onClick={() => handleReject(request)}
                        disabled={processingId === request.friendshipId}
                        title="Reject"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {activeTab === 'outgoing' && (
          <>
            {requests.outgoing.length === 0 ? (
              <div className="friend-requests__empty">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
                <p>No outgoing requests</p>
              </div>
            ) : (
              <div className="request-list">
                {requests.outgoing.map(request => (
                  <div key={request.friendshipId} className="request-item request-item--outgoing">
                    <div className="request-item__avatar">
                      {request.avatarUrl ? (
                        <img src={request.avatarUrl} alt={request.username} />
                      ) : (
                        <div className="avatar-placeholder">
                          {request.username.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="request-item__info">
                      <span className="request-item__username">{request.username}</span>
                      <span className="request-item__meta">
                        ELO: {request.eloRating} • Sent {formatTimeAgo(request.createdAt)}
                      </span>
                    </div>
                    <div className="request-item__actions">
                      <button
                        className="request-btn request-btn--cancel"
                        onClick={() => handleCancel(request)}
                        disabled={processingId === request.friendshipId}
                        title="Cancel request"
                      >
                        {processingId === request.friendshipId ? (
                          <span className="btn-spinner" />
                        ) : (
                          <>Cancel</>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default FriendRequests;