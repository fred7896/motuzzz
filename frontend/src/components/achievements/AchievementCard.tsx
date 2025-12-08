/**
 * Composant de carte d'achievement
 * 
 * Affiche un achievement avec :
 * - Icône et nom
 * - État débloqué/verrouillé
 * - Barre de progression
 * - Points
 * 
 * @author Wordle Multiplayer Team
 */

import React from 'react';
import { UserAchievement } from '@/services/achievement.service';
import { getDefaultIcon, getCategoryColor, formatProgress } from '@/services/achievement.service';
import './AchievementCard.less';

// ==========================================
// Types
// ==========================================

interface AchievementCardProps {
  /** L'achievement à afficher */
  achievement: UserAchievement;
  
  /** Callback au clic sur la carte */
  onClick?: (achievement: UserAchievement) => void;
  
  /** Afficher la version compacte */
  compact?: boolean;
  
  /** Animation d'entrée */
  animate?: boolean;
  
  /** Délai d'animation (pour le stagger) */
  animationDelay?: number;
}

// ==========================================
// Composant
// ==========================================

const AchievementCard: React.FC<AchievementCardProps> = ({
  achievement,
  onClick,
  compact = false,
  animate = false,
  animationDelay = 0,
}) => {
  const {
    name,
    description,
    iconUrl,
    conditionType,
    points,
    unlocked,
    unlockedAt,
    progress,
    conditionValue,
    progressPercentage,
  } = achievement;

  // Déterminer l'icône à afficher
  const icon = iconUrl || getDefaultIcon(conditionType);
  
  // Déterminer la couleur de catégorie
  const categoryColor = getCategoryColor(conditionType);

  // Formater la date de déblocage
  const formatUnlockedDate = (dateStr: string | null): string => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  // Gérer le clic sur la carte
  const handleClick = () => {
    if (onClick) {
      onClick(achievement);
    }
  };

  // Classes CSS
  const cardClasses = [
    'achievement-card',
    unlocked ? 'achievement-card--unlocked' : 'achievement-card--locked',
    compact ? 'achievement-card--compact' : '',
    animate ? 'achievement-card--animate' : '',
    `achievement-card--${categoryColor}`,
  ].filter(Boolean).join(' ');

  // Style pour le délai d'animation
  const cardStyle: React.CSSProperties = animate && animationDelay > 0
    ? { animationDelay: `${animationDelay}ms` }
    : {};

  return (
    <div 
      className={cardClasses} 
      onClick={handleClick}
      style={cardStyle}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      {/* Icône */}
      <div className="achievement-card__icon">
        {iconUrl ? (
          <img src={iconUrl} alt={name} />
        ) : (
          <span className="achievement-card__icon-emoji">{icon}</span>
        )}
        {unlocked && (
          <div className="achievement-card__check">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
              <polyline points="20,6 9,17 4,12" />
            </svg>
          </div>
        )}
      </div>

      {/* Contenu */}
      <div className="achievement-card__content">
        <h3 className="achievement-card__name">{name}</h3>
        
        {!compact && (
          <p className="achievement-card__description">{description}</p>
        )}

        {/* Progression ou date de déblocage */}
        {unlocked ? (
          <div className="achievement-card__unlocked-info">
            <span className="achievement-card__date">
              Débloqué le {formatUnlockedDate(unlockedAt)}
            </span>
          </div>
        ) : (
          <div className="achievement-card__progress">
            <div className="achievement-card__progress-bar">
              <div 
                className="achievement-card__progress-fill"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <span className="achievement-card__progress-text">
              {formatProgress(achievement)}
            </span>
          </div>
        )}
      </div>

      {/* Points */}
      <div className="achievement-card__points">
        <span className="achievement-card__points-value">{points}</span>
        <span className="achievement-card__points-label">pts</span>
      </div>

      {/* Overlay pour les achievements verrouillés */}
      {!unlocked && (
        <div className="achievement-card__lock-overlay">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C9.24 2 7 4.24 7 7v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V11c0-1.1-.9-2-2-2h-1V7c0-2.76-2.24-5-5-5zm0 2c1.66 0 3 1.34 3 3v2H9V7c0-1.66 1.34-3 3-3zm0 10c1.1 0 2 .9 2 2s-.9 2-2 2-2-.9-2-2 .9-2 2-2z"/>
          </svg>
        </div>
      )}
    </div>
  );
};

export default AchievementCard;