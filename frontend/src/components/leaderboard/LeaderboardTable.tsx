import React, { useMemo } from 'react';
import { LeaderboardEntry } from '@/types';
import { formatNumber, getInitials, getAvatarColor } from '@/utils/helpers';
import { ChartIcon } from '@/components/common/Icons';
import RankBadge, { RankChange } from './RankBadge';
import './LeaderboardTable.less';

// ==========================================
// LEADERBOARD TABLE COMPONENT
// ==========================================

/**
 * Props for LeaderboardTable component
 */
interface LeaderboardTableProps {
  /** Array of leaderboard entries to display */
  entries: LeaderboardEntry[];
  /** Current user's ID (to highlight their row) */
  currentUserId?: string;
  /** Whether data is loading */
  isLoading?: boolean;
  /** Whether to show the rank change column */
  showRankChange?: boolean;
  /** Whether to use compact mode */
  compact?: boolean;
  /** Empty state message */
  emptyMessage?: string;
  /** Callback when a player row is clicked */
  onPlayerClick?: (userId: string) => void;
}

/**
 * Table column configuration
 */
interface TableColumn {
  key: string;
  label: string;
  className: string;
  hideOnMobile?: boolean;
}

/**
 * LeaderboardTable - Displays leaderboard entries in a sortable table format
 * 
 * Features:
 * - Highlights current user's position
 * - Top 3 special styling with medals
 * - Responsive design with column hiding on mobile
 * - Loading skeleton state
 * - Empty state
 */
const LeaderboardTable: React.FC<LeaderboardTableProps> = ({
  entries,
  currentUserId,
  isLoading = false,
  showRankChange = false,
  compact = false,
  emptyMessage = 'Aucune entrée trouvée',
  onPlayerClick,
}) => {
  /**
   * Table column definitions
   */
  const columns: TableColumn[] = useMemo(() => {
    const cols: TableColumn[] = [
      { key: 'rank', label: 'Rang', className: 'col-rank' },
      { key: 'player', label: 'Joueur', className: 'col-player' },
      { key: 'games', label: 'Parties', className: 'col-games', hideOnMobile: true },
      { key: 'wins', label: 'Victoires', className: 'col-wins' },
      { key: 'winRate', label: '% Victoire', className: 'col-rate', hideOnMobile: true },
      { key: 'elo', label: 'ELO', className: 'col-score' },
    ];

    if (showRankChange) {
      cols.splice(1, 0, { key: 'change', label: '', className: 'col-change' });
    }

    return cols;
  }, [showRankChange]);

  /**
   * Render loading skeleton rows
   */
  const renderSkeleton = () => {
    return Array.from({ length: 10 }).map((_, index) => (
      <div key={`skeleton-${index}`} className="table-row table-row--skeleton">
        <span className="col-rank">
          <div className="skeleton skeleton-badge" />
        </span>
        <span className="col-player">
          <div className="skeleton skeleton-avatar" />
          <div className="skeleton skeleton-name" />
        </span>
        <span className="col-games hide-mobile">
          <div className="skeleton skeleton-text" />
        </span>
        <span className="col-wins">
          <div className="skeleton skeleton-text" />
        </span>
        <span className="col-rate hide-mobile">
          <div className="skeleton skeleton-text" />
        </span>
        <span className="col-score">
          <div className="skeleton skeleton-text" />
        </span>
      </div>
    ));
  };

  /**
   * Render table header
   */
  const renderHeader = () => (
    <div className="table-header">
      {columns.map((col) => (
        <span
          key={col.key}
          className={`${col.className} ${col.hideOnMobile ? 'hide-mobile' : ''}`}
        >
          {col.label}
        </span>
      ))}
    </div>
  );

  /**
   * Render player avatar
   */
  const renderAvatar = (entry: LeaderboardEntry) => {
    const { user } = entry;
    const avatarColor = getAvatarColor(user.username);

    return (
      <div
        className="player-avatar"
        style={{ backgroundColor: avatarColor }}
      >
        {user.avatar ? (
          <img
            src={user.avatar}
            alt={user.username}
            loading="lazy"
          />
        ) : (
          <span className="avatar-initials">{getInitials(user.username)}</span>
        )}
      </div>
    );
  };

  /**
   * Render a single entry row
   */
  const renderRow = (entry: LeaderboardEntry, index: number) => {
    const isCurrentUser = currentUserId === entry.user.id;
    const isTopThree = entry.rank <= 3;

    const rowClasses = [
      'table-row',
      isTopThree ? 'top-three' : '',
      isCurrentUser ? 'current-user' : '',
      onPlayerClick ? 'clickable' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <div
        key={entry.user.id}
        className={rowClasses}
        onClick={() => onPlayerClick?.(entry.user.id)}
        role={onPlayerClick ? 'button' : undefined}
        tabIndex={onPlayerClick ? 0 : undefined}
        onKeyPress={(e) => {
          if (e.key === 'Enter' && onPlayerClick) {
            onPlayerClick(entry.user.id);
          }
        }}
      >
        <span className="col-rank">
          <RankBadge
            rank={entry.rank}
            size={compact ? 'small' : 'medium'}
            animated={entry.rank <= 3}
          />
        </span>

        {showRankChange && (
          <span className="col-change">
            <RankChange currentRank={entry.rank} />
          </span>
        )}

        <span className="col-player">
          {renderAvatar(entry)}
          <span className="player-name">
            {entry.user.username}
            {isCurrentUser && <span className="you-badge">You</span>}
          </span>
        </span>

        <span className="col-games hide-mobile">
          {formatNumber(entry.gamesPlayed)}
        </span>

        <span className="col-wins">
          {formatNumber(entry.gamesWon)}
        </span>

        <span className="col-rate hide-mobile">
          <span className="win-rate">
            {entry.winRate}%
          </span>
        </span>

        <span className="col-score">
          <span className="score-value">{formatNumber(entry.eloRating || 1000)}</span>
        </span>
      </div>
    );
  };

  /**
   * Render empty state
   */
  const renderEmpty = () => (
    <div className="table-empty">
      <div className="empty-icon"><ChartIcon size={48} /></div>
      <p className="empty-message">{emptyMessage}</p>
    </div>
  );

  // Component classes
  const tableClasses = [
    'leaderboard-table',
    compact ? 'leaderboard-table--compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={tableClasses}>
      {renderHeader()}

      <div className="table-body">
        {isLoading && renderSkeleton()}
        
        {!isLoading && entries.length === 0 && renderEmpty()}
        
        {!isLoading && entries.length > 0 && entries.map((entry, index) => renderRow(entry, index))}
      </div>
    </div>
  );
};

// ==========================================
// LEADERBOARD TABLE ROW (standalone export)
// ==========================================

/**
 * Props for standalone LeaderboardRow
 */
interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  isCurrentUser?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

/**
 * LeaderboardRow - A single row that can be used independently
 */
export const LeaderboardRow: React.FC<LeaderboardRowProps> = ({
  entry,
  isCurrentUser = false,
  compact = false,
  onClick,
}) => {
  const isTopThree = entry.rank <= 3;

  const rowClasses = [
    'leaderboard-row',
    isTopThree ? 'top-three' : '',
    isCurrentUser ? 'current-user' : '',
    onClick ? 'clickable' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={rowClasses} onClick={onClick}>
      <div className="row-rank">
        <RankBadge
          rank={entry.rank}
          size={compact ? 'small' : 'medium'}
        />
      </div>
      <div className="row-player">
        <div
          className="player-avatar"
          style={{ backgroundColor: getAvatarColor(entry.user.username) }}
        >
          {entry.user.avatar ? (
            <img src={entry.user.avatar} alt={entry.user.username} />
          ) : (
            getInitials(entry.user.username)
          )}
        </div>
        <span className="player-name">
          {entry.user.username}
          {isCurrentUser && <span className="you-badge">You</span>}
        </span>
      </div>
      <div className="row-stats">
        <span className="stat">
          <span className="stat-value">{formatNumber(entry.eloRating || 1000)}</span>
          <span className="stat-label">ELO</span>
        </span>
        <span className="stat">
          <span className="stat-value">{entry.winRate}%</span>
          <span className="stat-label">Victoires %</span>
        </span>
      </div>
    </div>
  );
};

export default LeaderboardTable;