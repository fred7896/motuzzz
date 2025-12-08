import { useState, useEffect, useCallback } from 'react';
import { LeaderboardEntry, LeaderboardPeriod } from '@/types';
import { useLeaderboardStore } from '@/store/leaderboardStore';
import { useAuthStore } from '@/store/authStore';
import leaderboardService from '@/services/leaderboard.service';
import { LeaderboardTable, RankBadge } from '@/components/leaderboard';
import { formatNumber } from '@/utils/helpers';
import './Leaderboard.less';

// ==========================================
// LEADERBOARD PAGE COMPONENT
// ==========================================

/**
 * Tab configuration for period selection
 */
interface TabConfig {
  value: LeaderboardPeriod | 'friends';
  label: string;
  icon: string;
  description: string;
}

/**
 * Leaderboard page with tabs, pagination, and user position highlight
 */
const Leaderboard = () => {
  // State
  const [period, setPeriod] = useState<LeaderboardPeriod | 'friends'>('daily');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  
  // Stores
  const { user, isAuthenticated } = useAuthStore();
  
  // Extract stable function references from store to avoid infinite loop
  const setLoadingForPeriod = useLeaderboardStore((state) => state.setLoadingForPeriod);
  const setLeaderboard = useLeaderboardStore((state) => state.setLeaderboard);
  const setStoreError = useLeaderboardStore((state) => state.setError);
  const isDataStale = useLeaderboardStore((state) => state.isDataStale);
  const lastUpdated = useLeaderboardStore((state) => state.lastUpdated);
  const userRanks = useLeaderboardStore((state) => state.userRanks);

  // Constants
  const ITEMS_PER_PAGE = 50;
  const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

  /**
   * Tab configurations
   */
  const tabs: TabConfig[] = [
    { value: 'daily', label: 'Today', icon: '📅', description: 'Daily rankings' },
    { value: 'weekly', label: 'This Week', icon: '📆', description: 'Weekly rankings' },
    { value: 'monthly', label: 'This Month', icon: '🗓️', description: 'Monthly rankings' },
    { value: 'allTime', label: 'All Time', icon: '🏆', description: 'Overall rankings' },
    { value: 'friends', label: 'Friends', icon: '👥', description: 'Friends only' },
  ];

  /**
   * Fetch leaderboard data
   */
  const fetchLeaderboard = useCallback(async (forceFresh = false) => {
    // Friends leaderboard requires authentication
    if (period === 'friends' && !isAuthenticated) {
      setError('Please log in to view friends leaderboard');
      setEntries([]);
      setIsLoading(false);
      return;
    }

    // Check if data is fresh in store (unless forced refresh)
    // We need to get fresh state from the store for cache check
    const storeState = useLeaderboardStore.getState();
    if (!forceFresh && !isDataStale(period)) {
      const cachedEntries = storeState[period];
      if (cachedEntries.length > 0) {
        setEntries(cachedEntries);
        setUserRank(storeState.userRanks[period]);
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(true);
    setError(null);
    setLoadingForPeriod(period, true);

    try {
      const data = await leaderboardService.fetchLeaderboard(period, {
        page,
        limit: ITEMS_PER_PAGE,
      });

      setEntries(data.entries);
      setUserRank(data.userRank);
      
      if (data.pagination) {
        setTotalPages(data.pagination.totalPages);
      }

      // Update store
      setLeaderboard(period, data.entries, data.userRank || undefined);

    } catch (err: any) {
      const errorMessage = err.message || 'Failed to load leaderboard';
      setError(errorMessage);
      setStoreError(errorMessage);
      console.error('Leaderboard error:', err);
    } finally {
      setIsLoading(false);
      setLoadingForPeriod(period, false);
    }
  }, [period, page, isAuthenticated, isDataStale, setLoadingForPeriod, setLeaderboard, setStoreError]);

  /**
   * Effect: Fetch data when period or page changes
   */
  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  /**
   * Effect: Auto-refresh interval
   */
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(() => {
      fetchLeaderboard(true);
    }, AUTO_REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [autoRefresh, fetchLeaderboard]);

  /**
   * Handle tab change
   */
  const handleTabChange = (newPeriod: LeaderboardPeriod | 'friends') => {
    setPeriod(newPeriod);
    setPage(1);
  };

  /**
   * Handle pagination
   */
  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /**
   * Handle refresh button click
   */
  const handleRefresh = () => {
    fetchLeaderboard(true);
  };

  /**
   * Render user rank banner
   */
  const renderUserRankBanner = () => {
    if (!isAuthenticated || userRank === null) return null;

    const userEntry = entries.find((e) => e.user.id === user?.id);

    return (
      <div className="user-rank-banner">
        <div className="banner-content">
          <div className="banner-rank">
            <RankBadge rank={userRank} size="large" animated />
          </div>
          <div className="banner-info">
            <h3 className="banner-title">Your Ranking</h3>
            <p className="banner-subtitle">
              {period === 'friends' ? 'Among friends' : `${tabs.find(t => t.value === period)?.description}`}
            </p>
          </div>
          {userEntry && (
            <div className="banner-stats">
              <div className="stat">
                <span className="stat-value">{formatNumber(userEntry.score)}</span>
                <span className="stat-label">Score</span>
              </div>
              <div className="stat">
                <span className="stat-value">{userEntry.winRate}%</span>
                <span className="stat-label">Win Rate</span>
              </div>
              <div className="stat">
                <span className="stat-value">{formatNumber(userEntry.gamesWon)}</span>
                <span className="stat-label">Wins</span>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  /**
   * Render pagination controls
   */
  const renderPagination = () => {
    if (totalPages <= 1) return null;

    const pageNumbers: number[] = [];
    const maxVisiblePages = 5;
    let startPage = Math.max(1, page - Math.floor(maxVisiblePages / 2));
    const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

    if (endPage - startPage < maxVisiblePages - 1) {
      startPage = Math.max(1, endPage - maxVisiblePages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pageNumbers.push(i);
    }

    return (
      <div className="pagination">
        <button
          className="pagination-btn"
          disabled={page === 1}
          onClick={() => handlePageChange(1)}
          title="First page"
        >
          «
        </button>
        <button
          className="pagination-btn"
          disabled={page === 1}
          onClick={() => handlePageChange(page - 1)}
          title="Previous page"
        >
          ‹
        </button>

        {startPage > 1 && <span className="pagination-ellipsis">...</span>}

        {pageNumbers.map((pageNum) => (
          <button
            key={pageNum}
            className={`pagination-btn ${page === pageNum ? 'active' : ''}`}
            onClick={() => handlePageChange(pageNum)}
          >
            {pageNum}
          </button>
        ))}

        {endPage < totalPages && <span className="pagination-ellipsis">...</span>}

        <button
          className="pagination-btn"
          disabled={page === totalPages}
          onClick={() => handlePageChange(page + 1)}
          title="Next page"
        >
          ›
        </button>
        <button
          className="pagination-btn"
          disabled={page === totalPages}
          onClick={() => handlePageChange(totalPages)}
          title="Last page"
        >
          »
        </button>
      </div>
    );
  };

  /**
   * Render error state
   */
  if (error && entries.length === 0) {
    return (
      <div className="leaderboard-page">
        <div className="leaderboard-error">
          <div className="error-icon">⚠️</div>
          <h2>Unable to load leaderboard</h2>
          <p>{error}</p>
          <button className="retry-btn" onClick={handleRefresh}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="leaderboard-page">
      {/* Header */}
      <div className="leaderboard-header">
        <h1 className="leaderboard-title">
          <span className="title-icon">🏆</span>
          Leaderboard
        </h1>
        <div className="header-actions">
          <label className="auto-refresh-toggle">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            <span>Auto-refresh</span>
          </label>
          <button
            className="refresh-btn"
            onClick={handleRefresh}
            disabled={isLoading}
            title="Refresh leaderboard"
          >
            <span className={`refresh-icon ${isLoading ? 'spinning' : ''}`}>🔄</span>
          </button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="tab-navigation">
        <div className="tabs">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              className={`tab-btn ${period === tab.value ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.value)}
              disabled={tab.value === 'friends' && !isAuthenticated}
              title={tab.value === 'friends' && !isAuthenticated ? 'Login required' : tab.description}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-label">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* User Rank Banner */}
      {renderUserRankBanner()}

      {/* Leaderboard Table */}
      <div className="leaderboard-content">
        <LeaderboardTable
          entries={entries}
          currentUserId={user?.id}
          isLoading={isLoading}
          emptyMessage={
            period === 'friends'
              ? 'No friends on the leaderboard yet. Add some friends!'
              : 'No data available for this period'
          }
        />

        {/* Error Banner (if data still displayed) */}
        {error && entries.length > 0 && (
          <div className="error-banner">
            <span>⚠️ {error}</span>
            <button onClick={handleRefresh}>Retry</button>
          </div>
        )}

        {/* Pagination */}
        {!isLoading && entries.length > 0 && renderPagination()}

        {/* Footer Info */}
        <div className="leaderboard-footer">
          <p className="update-info">
            Rankings update every 5 minutes
            {lastUpdated[period] && (
              <span className="last-updated">
                • Last updated: {new Date(lastUpdated[period]!).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;