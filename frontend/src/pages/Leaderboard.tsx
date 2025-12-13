import { useState, useEffect, useCallback } from 'react';
import { LeaderboardEntry, LeaderboardPeriod } from '@/types';
import { useLeaderboardStore } from '@/store/leaderboardStore';
import { useAuthStore } from '@/store/authStore';
import leaderboardService from '@/services/leaderboard.service';
import { LeaderboardTable, RankBadge } from '@/components/leaderboard';
import { formatNumber } from '@/utils/helpers';
import {
  CalendarDayIcon,
  CalendarWeekIcon,
  CalendarMonthIcon,
  TrophyIcon,
  RefreshIcon,
  WarningIcon
} from '@/components/common/Icons';
import './Leaderboard.less';

// ==========================================
// LEADERBOARD PAGE COMPONENT
// ==========================================

/**
 * Tab configuration for period selection
 */
interface TabConfig {
  value: LeaderboardPeriod;
  label: string;
  icon: React.ReactNode;
  description: string;
}

/**
 * Leaderboard page with tabs, pagination, and user position highlight
 */
const Leaderboard = () => {
  // State
  const [period, setPeriod] = useState<LeaderboardPeriod>('daily');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(false);
  
  // Stores
  const { user, isAuthenticated } = useAuthStore();
  
  // Extract stable function references from store to avoid infinite loop
  const setLoadingForPeriod = useLeaderboardStore((state) => state.setLoadingForPeriod);
  const setLeaderboard = useLeaderboardStore((state) => state.setLeaderboard);
  const setStoreError = useLeaderboardStore((state) => state.setError);
  const isDataStale = useLeaderboardStore((state) => state.isDataStale);
  const lastUpdated = useLeaderboardStore((state) => state.lastUpdated);
  // TODO: remove unused variable
  // const userRanks = useLeaderboardStore((state) => state.userRanks);

  // Constants
  const ITEMS_PER_PAGE = 50;
  const AUTO_REFRESH_INTERVAL = 5 * 60 * 1000; // 5 minutes

  /**
   * Tab configurations
   */
  const tabs: TabConfig[] = [
    { value: 'daily', label: 'Aujourd\'hui', icon: <CalendarDayIcon size={18} />, description: 'Classement du jour' },
    { value: 'weekly', label: 'Cette semaine', icon: <CalendarWeekIcon size={18} />, description: 'Classement de la semaine' },
    { value: 'monthly', label: 'Ce mois', icon: <CalendarMonthIcon size={18} />, description: 'Classement du mois' },
    { value: 'allTime', label: 'Toujours', icon: <TrophyIcon size={18} />, description: 'Classement général' },
  ];

  /**
   * Fetch leaderboard data
   */
  const fetchLeaderboard = useCallback(async (forceFresh = false) => {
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
      const errorMessage = err.message || 'Impossible de charger le classement';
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
  const handleTabChange = (newPeriod: LeaderboardPeriod) => {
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
    if (!isAuthenticated || !user) return null;

    const userEntry = entries.find((e) => e.user.id === user.id);
    const displayRank = userRank || (userEntry ? userEntry.rank : null);

    if (!displayRank && !userEntry) {
      // Show banner with just ELO if user is not ranked yet
      return (
        <div className="user-rank-banner">
          <div className="banner-content">
            <div className="banner-info">
              <h3 className="banner-title">Votre profil</h3>
              <p className="banner-subtitle">
                {`${tabs.find(t => t.value === period)?.description}`}
              </p>
            </div>
            <div className="banner-stats">
              <div className="stat">
                <span className="stat-value">{formatNumber(user.eloRating || 1000)}</span>
                <span className="stat-label">ELO</span>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="user-rank-banner">
        <div className="banner-content">
          <div className="banner-rank">
            {displayRank && <RankBadge rank={displayRank} size="large" animated />}
          </div>
          <div className="banner-info">
            <h3 className="banner-title">Votre classement</h3>
            <p className="banner-subtitle">
              {`${tabs.find(t => t.value === period)?.description}`}
            </p>
          </div>
          <div className="banner-stats">
            <div className="stat">
              <span className="stat-value">{formatNumber(userEntry?.eloRating || user.eloRating || 1000)}</span>
              <span className="stat-label">ELO</span>
            </div>
            {userEntry && (
              <>
                <div className="stat">
                  <span className="stat-value">{userEntry.winRate}%</span>
                  <span className="stat-label">Victoires %</span>
                </div>
                <div className="stat">
                  <span className="stat-value">{formatNumber(userEntry.gamesWon)}</span>
                  <span className="stat-label">Victoires</span>
                </div>
              </>
            )}
          </div>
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
          <div className="error-icon"><WarningIcon size={48} /></div>
          <h2>Impossible de charger le classement</h2>
          <p>{error}</p>
          <button className="retry-btn" onClick={handleRefresh}>
            Réessayer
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
          <span className="title-icon"><TrophyIcon size={32} /></span>
          Classement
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
            title="Actualiser le classement"
          >
            <span className={`refresh-icon ${isLoading ? 'spinning' : ''}`}>
              <RefreshIcon size={20} />
            </span>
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
              title={tab.description}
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
          emptyMessage="Aucune donnée disponible pour cette période"
        />

        {/* Error Banner (if data still displayed) */}
        {error && entries.length > 0 && (
          <div className="error-banner">
            <span className="error-content">
              <WarningIcon size={16} /> {error}
            </span>
            <button onClick={handleRefresh}>Réessayer</button>
          </div>
        )}

        {/* Pagination */}
        {!isLoading && entries.length > 0 && renderPagination()}

        {/* Footer Info */}
        <div className="leaderboard-footer">
          <p className="update-info">
            Le classement est mis à jour toutes les 5 minutes
            {lastUpdated[period] && (
              <span className="last-updated">
                • Dernière mise à jour : {new Date(lastUpdated[period]!).toLocaleTimeString()}
              </span>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default Leaderboard;