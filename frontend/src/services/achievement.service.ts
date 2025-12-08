/**
 * Service frontend pour les achievements
 * 
 * Gère les appels API pour :
 * - Récupérer les achievements de l'utilisateur
 * - Récupérer le résumé des achievements
 * - Forcer une vérification des achievements
 * 
 * @author Wordle Multiplayer Team
 */

import api from './api';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Achievement avec statut de déblocage pour un utilisateur
 */
export interface UserAchievement {
  id: string;
  name: string;
  description: string;
  iconUrl: string | null;
  conditionType: string;
  conditionValue: number;
  points: number;
  unlocked: boolean;
  unlockedAt: string | null;
  progress: number;
  progressPercentage: number;
}

/**
 * Achievement nouvellement débloqué
 */
export interface UnlockedAchievement {
  id: string;
  name: string;
  description: string;
  iconUrl: string | null;
  points: number;
  unlockedAt: string;
}

/**
 * Résumé des achievements
 */
export interface AchievementsSummary {
  total: number;
  unlocked: number;
  points: number;
  recentUnlocks: UserAchievement[];
}

/**
 * Résultat de la vérification des achievements
 */
export interface CheckAchievementsResult {
  newlyUnlocked: UnlockedAchievement[];
  totalPoints: number;
}

/**
 * Réponse API standard
 */
interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// ==========================================
// Service Functions
// ==========================================

/**
 * Récupère tous les achievements avec le statut pour l'utilisateur connecté
 * 
 * @returns Liste des achievements avec progression
 * 
 * @example
 * ```typescript
 * const achievements = await achievementService.getUserAchievements();
 * achievements.forEach(a => {
 *   console.log(`${a.name}: ${a.unlocked ? '✓' : `${a.progressPercentage}%`}`);
 * });
 * ```
 */
export async function getUserAchievements(): Promise<UserAchievement[]> {
  const response = await api.get<ApiResponse<UserAchievement[]>>('/achievements');
  return response.data.data;
}

/**
 * Récupère le résumé des achievements
 * 
 * @returns Résumé avec total, débloqués, points et récents
 */
export async function getAchievementsSummary(): Promise<AchievementsSummary> {
  const response = await api.get<ApiResponse<AchievementsSummary>>('/achievements/summary');
  return response.data.data;
}

/**
 * Récupère le total des points d'achievements
 * 
 * @returns Le nombre de points total
 */
export async function getUserPoints(): Promise<number> {
  const response = await api.get<ApiResponse<{ points: number }>>('/achievements/points');
  return response.data.data.points;
}

/**
 * Force une vérification des achievements pour l'utilisateur connecté
 * Utile pour synchroniser les achievements après des actions hors ligne
 * 
 * @returns Les achievements nouvellement débloqués
 */
export async function checkAchievements(): Promise<CheckAchievementsResult> {
  const response = await api.post<ApiResponse<CheckAchievementsResult>>('/achievements/check');
  return response.data.data;
}

/**
 * Récupère les achievements publics d'un utilisateur spécifique
 * 
 * @param userId - L'identifiant de l'utilisateur
 * @returns Liste des achievements débloqués par l'utilisateur
 */
export async function getPublicUserAchievements(userId: string): Promise<UserAchievement[]> {
  const response = await api.get<ApiResponse<UserAchievement[]>>(`/achievements/user/${userId}`);
  return response.data.data;
}

// ==========================================
// Helper Functions
// ==========================================

/**
 * Obtient l'icône par défaut pour un type de condition
 * 
 * @param conditionType - Le type de condition
 * @returns L'emoji correspondant
 */
export function getDefaultIcon(conditionType: string): string {
  const icons: Record<string, string> = {
    games_won: '🏆',
    games_played: '🎮',
    streak: '🔥',
    speed: '⚡',
    perfect_guess: '💯',
    friends: '👥',
    messages: '💬',
    daily_wins: '📅',
    elo: '📈',
  };
  
  return icons[conditionType] || '🎯';
}

/**
 * Obtient la couleur de catégorie pour un type de condition
 * 
 * @param conditionType - Le type de condition
 * @returns La classe CSS de couleur
 */
export function getCategoryColor(conditionType: string): string {
  const colors: Record<string, string> = {
    games_won: 'gold',
    games_played: 'blue',
    streak: 'orange',
    speed: 'cyan',
    perfect_guess: 'purple',
    friends: 'green',
    messages: 'pink',
    daily_wins: 'yellow',
    elo: 'red',
  };
  
  return colors[conditionType] || 'gray';
}

/**
 * Formate la progression d'un achievement
 * 
 * @param achievement - L'achievement à formater
 * @returns La chaîne de progression formatée
 */
export function formatProgress(achievement: UserAchievement): string {
  const { conditionType, progress, conditionValue } = achievement;
  
  switch (conditionType) {
    case 'speed':
      return `${progress}s / ${conditionValue}s`;
    case 'elo':
      return `${progress} / ${conditionValue}`;
    default:
      return `${progress} / ${conditionValue}`;
  }
}

// ==========================================
// Export Default
// ==========================================

const achievementService = {
  getUserAchievements,
  getAchievementsSummary,
  getUserPoints,
  checkAchievements,
  getPublicUserAchievements,
  getDefaultIcon,
  getCategoryColor,
  formatProgress,
};

export default achievementService;