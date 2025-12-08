import { create } from 'zustand';
import { LeaderboardEntry, LeaderboardPeriod, Leaderboard } from '@/types';

// ===================================
// LEADERBOARD STORE - STATE MANAGEMENT
// ===================================

/**
 * Leaderboard state interface
 * Manages different leaderboard periods and their data
 */
interface LeaderboardState {
  // Leaderboard data by period
  daily: LeaderboardEntry[];
  weekly: LeaderboardEntry[];
  monthly: LeaderboardEntry[];
  allTime: LeaderboardEntry[];
  friends: LeaderboardEntry[];
  
  // Current selected period
  currentPeriod: LeaderboardPeriod | 'friends';
  
  // User's rank in each leaderboard
  userRanks: {
    daily: number | null;
    weekly: number | null;
    monthly: number | null;
    allTime: number | null;
    friends: number | null;
  };
  
  // Last update timestamps
  lastUpdated: {
    daily: string | null;
    weekly: string | null;
    monthly: string | null;
    allTime: string | null;
    friends: string | null;
  };
  
  // Loading states per period
  loadingStates: {
    daily: boolean;
    weekly: boolean;
    monthly: boolean;
    allTime: boolean;
    friends: boolean;
  };
  
  // Global loading state
  isLoading: boolean;
  
  // Error state
  error: string | null;
}

/**
 * Leaderboard actions interface
 * All actions available for leaderboard management
 */
interface LeaderboardActions {
  // Data setters
  setLeaderboard: (
    period: LeaderboardPeriod | 'friends',
    data: LeaderboardEntry[],
    userRank?: number
  ) => void;
  setFullLeaderboard: (leaderboard: Leaderboard) => void;
  
  // Period selection
  setCurrentPeriod: (period: LeaderboardPeriod | 'friends') => void;
  
  // Loading management
  setLoading: (isLoading: boolean) => void;
  setLoadingForPeriod: (period: LeaderboardPeriod | 'friends', isLoading: boolean) => void;
  
  // Error management
  setError: (error: string | null) => void;
  clearError: () => void;
  
  // User rank management
  setUserRank: (period: LeaderboardPeriod | 'friends', rank: number | null) => void;
  
  // Data retrieval helpers
  getCurrentLeaderboard: () => LeaderboardEntry[];
  getUserRankForCurrentPeriod: () => number | null;
  
  // Cache management
  isDataStale: (period: LeaderboardPeriod | 'friends', maxAge?: number) => boolean;
  invalidateCache: (period?: LeaderboardPeriod | 'friends') => void;
  
  // Reset store
  reset: () => void;
}

// Combined store type
type LeaderboardStore = LeaderboardState & LeaderboardActions;

/**
 * Default cache max age (5 minutes)
 */
const DEFAULT_CACHE_MAX_AGE = 5 * 60 * 1000;

/**
 * Initial state for the leaderboard store
 */
const initialState: LeaderboardState = {
  daily: [],
  weekly: [],
  monthly: [],
  allTime: [],
  friends: [],
  currentPeriod: 'daily',
  userRanks: {
    daily: null,
    weekly: null,
    monthly: null,
    allTime: null,
    friends: null,
  },
  lastUpdated: {
    daily: null,
    weekly: null,
    monthly: null,
    allTime: null,
    friends: null,
  },
  loadingStates: {
    daily: false,
    weekly: false,
    monthly: false,
    allTime: false,
    friends: false,
  },
  isLoading: false,
  error: null,
};

/**
 * Create leaderboard store with Zustand
 * Manages all leaderboard-related state and actions
 */
export const useLeaderboardStore = create<LeaderboardStore>()((set, get) => ({
  ...initialState,

  /**
   * Set leaderboard data for a specific period
   * @param period - The leaderboard period (daily, weekly, monthly, allTime, friends)
   * @param data - Array of leaderboard entries
   * @param userRank - Optional user's rank in this leaderboard
   */
  setLeaderboard: (
    period: LeaderboardPeriod | 'friends',
    data: LeaderboardEntry[],
    userRank?: number
  ) => {
    set((state) => ({
      [period]: data,
      userRanks: {
        ...state.userRanks,
        [period]: userRank ?? state.userRanks[period],
      },
      lastUpdated: {
        ...state.lastUpdated,
        [period]: new Date().toISOString(),
      },
      loadingStates: {
        ...state.loadingStates,
        [period]: false,
      },
    }));
  },

  /**
   * Set full leaderboard data from API response
   * @param leaderboard - Complete leaderboard object from API
   */
  setFullLeaderboard: (leaderboard: Leaderboard) => {
    const { period, entries, userRank, updatedAt } = leaderboard;
    
    set((state) => ({
      [period]: entries,
      userRanks: {
        ...state.userRanks,
        [period]: userRank ?? null,
      },
      lastUpdated: {
        ...state.lastUpdated,
        [period]: updatedAt,
      },
      loadingStates: {
        ...state.loadingStates,
        [period]: false,
      },
    }));
  },

  /**
   * Set the currently selected leaderboard period
   * @param period - The period to select
   */
  setCurrentPeriod: (period: LeaderboardPeriod | 'friends') => {
    set({ currentPeriod: period });
  },

  /**
   * Set global loading state
   * @param isLoading - Whether loading is in progress
   */
  setLoading: (isLoading: boolean) => {
    set({ isLoading });
  },

  /**
   * Set loading state for a specific period
   * @param period - The period to set loading state for
   * @param isLoading - Whether loading is in progress
   */
  setLoadingForPeriod: (period: LeaderboardPeriod | 'friends', isLoading: boolean) => {
    set((state) => ({
      loadingStates: {
        ...state.loadingStates,
        [period]: isLoading,
      },
    }));
  },

  /**
   * Set error message
   * @param error - Error message or null to clear
   */
  setError: (error: string | null) => {
    set({ error });
  },

  /**
   * Clear any error message
   */
  clearError: () => {
    set({ error: null });
  },

  /**
   * Set user's rank for a specific period
   * @param period - The leaderboard period
   * @param rank - The user's rank (null if not ranked)
   */
  setUserRank: (period: LeaderboardPeriod | 'friends', rank: number | null) => {
    set((state) => ({
      userRanks: {
        ...state.userRanks,
        [period]: rank,
      },
    }));
  },

  /**
   * Get leaderboard entries for the currently selected period
   * @returns Array of leaderboard entries for current period
   */
  getCurrentLeaderboard: (): LeaderboardEntry[] => {
    const state = get();
    return state[state.currentPeriod];
  },

  /**
   * Get user's rank for the currently selected period
   * @returns User's rank or null if not ranked
   */
  getUserRankForCurrentPeriod: (): number | null => {
    const state = get();
    return state.userRanks[state.currentPeriod];
  },

  /**
   * Check if leaderboard data for a period is stale (needs refresh)
   * @param period - The period to check
   * @param maxAge - Maximum age in milliseconds (default: 5 minutes)
   * @returns True if data is stale or doesn't exist
   */
  isDataStale: (
    period: LeaderboardPeriod | 'friends',
    maxAge: number = DEFAULT_CACHE_MAX_AGE
  ): boolean => {
    const state = get();
    const lastUpdated = state.lastUpdated[period];
    
    if (!lastUpdated) return true;
    
    const lastUpdateTime = new Date(lastUpdated).getTime();
    const now = Date.now();
    
    return now - lastUpdateTime > maxAge;
  },

  /**
   * Invalidate cache for one or all periods
   * @param period - Optional specific period to invalidate (all if not specified)
   */
  invalidateCache: (period?: LeaderboardPeriod | 'friends') => {
    if (period) {
      set((state) => ({
        lastUpdated: {
          ...state.lastUpdated,
          [period]: null,
        },
      }));
    } else {
      // Invalidate all caches
      set({
        lastUpdated: {
          daily: null,
          weekly: null,
          monthly: null,
          allTime: null,
          friends: null,
        },
      });
    }
  },

  /**
   * Reset store to initial state
   * Used when logging out or clearing all data
   */
  reset: () => {
    set(initialState);
  },
}));

// ===================================
// SELECTORS
// ===================================

/**
 * Select daily leaderboard entries
 */
export const selectDailyLeaderboard = (state: LeaderboardStore) => state.daily;

/**
 * Select weekly leaderboard entries
 */
export const selectWeeklyLeaderboard = (state: LeaderboardStore) => state.weekly;

/**
 * Select monthly leaderboard entries
 */
export const selectMonthlyLeaderboard = (state: LeaderboardStore) => state.monthly;

/**
 * Select all-time leaderboard entries
 */
export const selectAllTimeLeaderboard = (state: LeaderboardStore) => state.allTime;

/**
 * Select friends leaderboard entries
 */
export const selectFriendsLeaderboard = (state: LeaderboardStore) => state.friends;

/**
 * Select currently active period
 */
export const selectCurrentPeriod = (state: LeaderboardStore) => state.currentPeriod;

/**
 * Select user's ranks across all periods
 */
export const selectUserRanks = (state: LeaderboardStore) => state.userRanks;

/**
 * Select global loading state
 */
export const selectIsLoading = (state: LeaderboardStore) => state.isLoading;

/**
 * Select loading states for all periods
 */
export const selectLoadingStates = (state: LeaderboardStore) => state.loadingStates;

/**
 * Select error message
 */
export const selectError = (state: LeaderboardStore) => state.error;

/**
 * Select last updated timestamps
 */
export const selectLastUpdated = (state: LeaderboardStore) => state.lastUpdated;

/**
 * Create a selector for leaderboard by period
 * @param period - The leaderboard period
 * @returns Selector function for that period's leaderboard
 */
export const selectLeaderboardByPeriod = (period: LeaderboardPeriod | 'friends') => {
  return (state: LeaderboardStore) => state[period];
};

/**
 * Create a selector for loading state by period
 * @param period - The leaderboard period
 * @returns Selector function for that period's loading state
 */
export const selectIsLoadingByPeriod = (period: LeaderboardPeriod | 'friends') => {
  return (state: LeaderboardStore) => state.loadingStates[period];
};

export default useLeaderboardStore;