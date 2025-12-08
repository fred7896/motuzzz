// ===================================
// WORDLE MULTIPLAYER - STORE EXPORTS
// ===================================
// Central export file for all Zustand stores

// ===== AUTH STORE =====
export {
  useAuthStore,
  selectUser,
  selectIsAuthenticated,
  selectIsLoading as selectAuthIsLoading,
  selectError as selectAuthError,
  selectIsInitialized,
} from './authStore';

// ===== GAME STORE =====
export {
  useGameStore,
  selectCurrentGame,
  selectGrid,
  selectKeyboard,
  selectIsGameOver,
  selectIsWinner,
  selectAttempts,
  selectIsRevealing,
} from './gameStore';

// ===== UI STORE =====
export {
  useUIStore,
  selectTheme,
  selectModal,
  selectToasts,
  selectIsSidebarOpen,
  selectSettings,
  selectIsGlobalLoading,
} from './uiStore';

// ===== LEADERBOARD STORE =====
export {
  useLeaderboardStore,
  selectDailyLeaderboard,
  selectWeeklyLeaderboard,
  selectMonthlyLeaderboard,
  selectAllTimeLeaderboard,
  selectFriendsLeaderboard,
  selectCurrentPeriod,
  selectUserRanks,
  selectIsLoading as selectLeaderboardIsLoading,
  selectLoadingStates,
  selectError as selectLeaderboardError,
  selectLastUpdated,
  selectLeaderboardByPeriod,
  selectIsLoadingByPeriod,
} from './leaderboardStore';

// ===== ACHIEVEMENT STORE =====
export {
  useAchievementStore,
  selectUnlockedAchievements,
  selectLockedAchievements,
  selectNextAchievement,
  selectFirstPendingUnlock,
  selectAchievementsByCategory,
  selectCompletionPercentage,
  selectTotalPoints,
} from './achievementStore';

// ===== STORE TYPES =====
// Re-export store types for external use
export type { default as AuthStore } from './authStore';
export type { default as GameStore } from './gameStore';
export type { default as UIStore } from './uiStore';
export type { default as LeaderboardStore } from './leaderboardStore';
export type { default as AchievementStore } from './achievementStore';