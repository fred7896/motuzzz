/**
 * Page des achievements
 * 
 * Affiche la grille d'achievements avec :
 * - Achievements débloqués en couleur
 * - Achievements verrouillés en grisé avec progression
 * - Statistiques globales
 * - Filtrage par catégorie
 * 
 * @author Wordle Multiplayer Team
 */

import React, { useEffect, useState, useMemo } from 'react';
import { AchievementCard, UnlockModal } from '@/components/achievements';
import { useAchievementStore, selectCompletionPercentage, selectTotalPoints } from '@/store/achievementStore';
import { UserAchievement, UnlockedAchievement } from '@/services/achievement.service';
import { getCategoryColor } from '@/services/achievement.service';
import './Achievements.less';

// ==========================================
// Types
// ==========================================

type FilterType = 'all' | 'unlocked' | 'locked';

interface CategoryStats {
  name: string;
  key: string;
  total: number;
  unlocked: number;
  color: string;
}

// ==========================================
// Mapping des noms de catégories
// ==========================================

const CATEGORY_NAMES: Record<string, string> = {
  games_won: 'Victoires',
  games_played: 'Parties jouées',
  streak: 'Séries',
  speed: 'Vitesse',
  perfect_guess: 'Perfection',
  friends: 'Social',
  messages: 'Communication',
  daily_wins: 'Quotidien',
  elo: 'Classement',
};

// ==========================================
// Composant
// ==========================================

const Achievements: React.FC = () => {
  // Store
  const {
    achievements,
    loading,
    error,
    pendingUnlocks,
    fetchAchievements,
    dismissPendingUnlock,
  } = useAchievementStore();

  // Sélecteurs
  const completionPercentage = useAchievementStore(selectCompletionPercentage);
  const totalPoints = useAchievementStore(selectTotalPoints);

  // État local
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedAchievement, setSelectedAchievement] = useState<UserAchievement | null>(null);

  // Charger les achievements au montage
  useEffect(() => {
    fetchAchievements();
  }, [fetchAchievements]);

  // Achievement à afficher dans le modal de déblocage
  const pendingUnlock = pendingUnlocks.length > 0 ? pendingUnlocks[0] : null;

  // Calculer les statistiques par catégorie
  const categoryStats = useMemo<CategoryStats[]>(() => {
    const stats: Record<string, CategoryStats> = {};

    for (const achievement of achievements) {
      const key = achievement.conditionType;
      
      if (!stats[key]) {
        stats[key] = {
          name: CATEGORY_NAMES[key] || key,
          key,
          total: 0,
          unlocked: 0,
          color: getCategoryColor(key),
        };
      }
      
      stats[key].total++;
      if (achievement.unlocked) {
        stats[key].unlocked++;
      }
    }

    return Object.values(stats).sort((a, b) => a.name.localeCompare(b.name));
  }, [achievements]);

  // Filtrer les achievements
  const filteredAchievements = useMemo(() => {
    let filtered = [...achievements];

    // Filtre par statut
    if (filter === 'unlocked') {
      filtered = filtered.filter(a => a.unlocked);
    } else if (filter === 'locked') {
      filtered = filtered.filter(a => !a.unlocked);
    }

    // Filtre par catégorie
    if (selectedCategory) {
      filtered = filtered.filter(a => a.conditionType === selectedCategory);
    }

    return filtered;
  }, [achievements, filter, selectedCategory]);

  // Gérer le clic sur une carte
  const handleCardClick = (achievement: UserAchievement) => {
    setSelectedAchievement(achievement);
  };

  // Fermer le modal de détail
  const closeDetailModal = () => {
    setSelectedAchievement(null);
  };

  // Fermer le modal de déblocage
  const handleUnlockModalClose = () => {
    dismissPendingUnlock();
  };

  // Affichage de chargement
  if (loading && achievements.length === 0) {
    return (
      <div className="achievements-page">
        <div className="achievements-page__loading">
          <div className="achievements-page__spinner" />
          <p>Chargement des achievements...</p>
        </div>
      </div>
    );
  }

  // Affichage d'erreur
  if (error && achievements.length === 0) {
    return (
      <div className="achievements-page">
        <div className="achievements-page__error">
          <span className="achievements-page__error-icon">⚠️</span>
          <h2>Erreur de chargement</h2>
          <p>{error}</p>
          <button onClick={() => fetchAchievements()}>
            Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="achievements-page">
      {/* En-tête avec statistiques */}
      <header className="achievements-page__header">
        <h1 className="achievements-page__title">
          🏆 Achievements
        </h1>
        
        <div className="achievements-page__stats">
          <div className="achievements-page__stat">
            <span className="achievements-page__stat-value">{totalPoints}</span>
            <span className="achievements-page__stat-label">Points</span>
          </div>
          
          <div className="achievements-page__stat achievements-page__stat--progress">
            <div className="achievements-page__completion">
              <svg viewBox="0 0 36 36" className="achievements-page__circle">
                <path
                  className="achievements-page__circle-bg"
                  d="M18 2.0845
                    a 15.9155 15.9155 0 0 1 0 31.831
                    a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="achievements-page__circle-progress"
                  strokeDasharray={`${completionPercentage}, 100`}
                  d="M18 2.0845
                    a 15.9155 15.9155 0 0 1 0 31.831
                    a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <text x="18" y="20.5" className="achievements-page__circle-text">
                  {completionPercentage}%
                </text>
              </svg>
            </div>
            <span className="achievements-page__stat-label">Complétion</span>
          </div>
          
          <div className="achievements-page__stat">
            <span className="achievements-page__stat-value">
              {achievements.filter(a => a.unlocked).length}/{achievements.length}
            </span>
            <span className="achievements-page__stat-label">Débloqués</span>
          </div>
        </div>
      </header>

      {/* Filtres */}
      <div className="achievements-page__filters">
        {/* Filtres par statut */}
        <div className="achievements-page__filter-group">
          <button
            className={`achievements-page__filter-btn ${filter === 'all' ? 'achievements-page__filter-btn--active' : ''}`}
            onClick={() => setFilter('all')}
          >
            Tous
          </button>
          <button
            className={`achievements-page__filter-btn ${filter === 'unlocked' ? 'achievements-page__filter-btn--active' : ''}`}
            onClick={() => setFilter('unlocked')}
          >
            ✓ Débloqués
          </button>
          <button
            className={`achievements-page__filter-btn ${filter === 'locked' ? 'achievements-page__filter-btn--active' : ''}`}
            onClick={() => setFilter('locked')}
          >
            🔒 Verrouillés
          </button>
        </div>

        {/* Filtres par catégorie */}
        <div className="achievements-page__categories">
          <button
            className={`achievements-page__category-btn ${selectedCategory === null ? 'achievements-page__category-btn--active' : ''}`}
            onClick={() => setSelectedCategory(null)}
          >
            Toutes catégories
          </button>
          {categoryStats.map((cat) => (
            <button
              key={cat.key}
              className={`achievements-page__category-btn achievements-page__category-btn--${cat.color} ${selectedCategory === cat.key ? 'achievements-page__category-btn--active' : ''}`}
              onClick={() => setSelectedCategory(cat.key)}
            >
              {cat.name}
              <span className="achievements-page__category-count">
                {cat.unlocked}/{cat.total}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Grille d'achievements */}
      <div className="achievements-page__grid">
        {filteredAchievements.length > 0 ? (
          filteredAchievements.map((achievement, index) => (
            <AchievementCard
              key={achievement.id}
              achievement={achievement}
              onClick={handleCardClick}
              animate
              animationDelay={index * 50}
            />
          ))
        ) : (
          <div className="achievements-page__empty">
            <span className="achievements-page__empty-icon">🎯</span>
            <p>Aucun achievement trouvé avec ces filtres</p>
          </div>
        )}
      </div>

      {/* Modal de détail (optionnel) */}
      {selectedAchievement && (
        <div className="achievements-page__detail-modal" onClick={closeDetailModal}>
          <div 
            className="achievements-page__detail-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="achievements-page__detail-close"
              onClick={closeDetailModal}
            >
              ×
            </button>
            <AchievementCard 
              achievement={selectedAchievement}
            />
          </div>
        </div>
      )}

      {/* Modal de déblocage avec confettis */}
      <UnlockModal
        achievement={pendingUnlock as UnlockedAchievement | null}
        onClose={handleUnlockModalClose}
        autoCloseDelay={5000}
      />
    </div>
  );
};

export default Achievements;