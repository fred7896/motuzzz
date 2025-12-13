import React from 'react';
import './RankBadge.less';

// ==========================================
// RANK BADGE COMPONENT
// ==========================================

/**
 * Props for RankBadge component
 */
interface RankBadgeProps {
  /** The rank number to display */
  rank: number;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Whether to show animation effects */
  animated?: boolean;
  /** Additional CSS class */
  className?: string;
}

/**
 * RankBadge - Displays a player's rank with special styling for top 3
 * 
 * Features:
 * - Gold, silver, bronze medals for ranks 1-3
 * - Animated glow effects for top ranks
 * - Responsive sizing
 */
const RankBadge: React.FC<RankBadgeProps> = ({
  rank,
  size = 'medium',
  animated = true,
  className = '',
}) => {
  /**
   * Get the medal/badge display for a rank
   */
  const getBadgeContent = (): { emoji: string | null; label: string } => {
    switch (rank) {
      case 1:
        return { emoji: '🥇', label: '1st Place' };
      case 2:
        return { emoji: '🥈', label: '2nd Place' };
      case 3:
        return { emoji: '🥉', label: '3rd Place' };
      default:
        return { emoji: null, label: `Rank #${rank}` };
    }
  };

  /**
   * Get CSS classes based on rank
   */
  const getRankClass = (): string => {
    if (rank === 1) return 'rank-gold';
    if (rank === 2) return 'rank-silver';
    if (rank === 3) return 'rank-bronze';
    if (rank <= 10) return 'rank-top-ten';
    if (rank <= 50) return 'rank-top-fifty';
    return 'rank-default';
  };

  const { emoji, label } = getBadgeContent();
  const rankClass = getRankClass();

  const classNames = [
    'rank-badge',
    `rank-badge--${size}`,
    rankClass,
    animated && rank <= 3 ? 'rank-badge--animated' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classNames} title={label} aria-label={label}>
      {emoji ? (
        <span className="rank-badge__medal">{emoji}</span>
      ) : (
        <span className="rank-badge__number">#{rank}</span>
      )}
    </div>
  );
};

/**
 * RankBadgeCompact - A smaller version showing just the number/medal
 */
export const RankBadgeCompact: React.FC<Omit<RankBadgeProps, 'size'>> = ({
  rank,
  // TODO: remove unused variable
// animated = false,
  className = '',
}) => {
  const getMedalEmoji = (): string | null => {
    switch (rank) {
      case 1:
        return '🥇';
      case 2:
        return '🥈';
      case 3:
        return '🥉';
      default:
        return null;
    }
  };

  const medal = getMedalEmoji();

  return (
    <span className={`rank-badge-compact ${className}`}>
      {medal || `#${rank}`}
    </span>
  );
};

/**
 * RankChange - Shows rank change indicator (up/down arrow with delta)
 */
interface RankChangeProps {
  /** Previous rank */
  previousRank?: number;
  /** Current rank */
  currentRank: number;
  /** Size variant */
  size?: 'small' | 'medium';
}

export const RankChange: React.FC<RankChangeProps> = ({
  previousRank,
  currentRank,
  size = 'small',
}) => {
  if (previousRank === undefined || previousRank === currentRank) {
    return <span className={`rank-change rank-change--${size} rank-change--neutral`}>—</span>;
  }

  const delta = previousRank - currentRank;
  const isUp = delta > 0;

  return (
    <span
      className={`rank-change rank-change--${size} ${isUp ? 'rank-change--up' : 'rank-change--down'}`}
      title={`${isUp ? 'Up' : 'Down'} ${Math.abs(delta)} position${Math.abs(delta) !== 1 ? 's' : ''}`}
    >
      <span className="rank-change__arrow">{isUp ? '↑' : '↓'}</span>
      <span className="rank-change__delta">{Math.abs(delta)}</span>
    </span>
  );
};

export default RankBadge;