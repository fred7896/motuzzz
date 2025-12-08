/**
 * Store Zustand pour les achievements
 * 
 * Gère l'état global des achievements :
 * - Liste des achievements
 * - Achievements récemment débloqués (pour notification)
 * - Chargement et erreurs
 * 
 * @author Wordle Multiplayer Team
 */

import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import achievementService, { 
  UserAchievement, 
  UnlockedAchievement,
  AchievementsSummary 
} from '@/services/achievement.service';

// ==========================================
// Types
// ==========================================

interface AchievementState {
  /** Liste de tous les achievements avec leur statut */
  achievements: UserAchievement[];
  
  /** Résumé des achievements */
  summary: AchievementsSummary | null;
  
  /** Achievements nouvellement débloqués à afficher */
  pendingUnlocks: UnlockedAchievement[];
  
  /** État de chargement */
  loading: boolean;
  
  /** Message d'erreur */
  error: string | null;
  
  /** Dernier rafraîchissement */
  lastFetched: Date | null;
}

interface AchievementActions {
  /** Récupère tous les achievements */
  fetchAchievements: () => Promise<void>;
  
  /** Récupère le résumé des achievements */
  fetchSummary: () => Promise<void>;
  
  /** Force une vérification des achievements */
  checkAchievements: () => Promise<UnlockedAchievement[]>;
  
  /** Ajoute des achievements débloqués à la file d'attente */
  addPendingUnlocks: (achievements: UnlockedAchievement[]) => void;
  
  /** Retire le premier achievement de la file d'attente */
  dismissPendingUnlock: () => void;
  
  /** Vide la file d'attente des achievements */
  clearPendingUnlocks: () => void;
  
  /** Réinitialise le store */
  reset: () => void;
  
  /** Définit une erreur */
  setError: (error: string | null) => void;
}

type AchievementStore = AchievementState & AchievementActions;

// ==========================================
// État initial
// ==========================================

const initialState: AchievementState = {
  achievements: [],
  summary: null,
  pendingUnlocks: [],
  loading: false,
  error: null,
  lastFetched: null,
};

// ==========================================
// Store
// ==========================================

export const useAchievementStore = create<AchievementStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      /**
       * Récupère tous les achievements depuis l'API
       */
      fetchAchievements: async () => {
        // Éviter les appels multiples
        if (get().loading) return;

        set({ loading: true, error: null });

        try {
          const achievements = await achievementService.getUserAchievements();
          
          set({ 
            achievements, 
            loading: false,
            lastFetched: new Date(),
          });
        } catch (error: any) {
          const errorMessage = error.response?.data?.message || 
            'Erreur lors du chargement des achievements';
          
          set({ 
            error: errorMessage, 
            loading: false 
          });
          
          console.error('Erreur fetchAchievements:', error);
        }
      },

      /**
       * Récupère le résumé des achievements
       */
      fetchSummary: async () => {
        try {
          const summary = await achievementService.getAchievementsSummary();
          set({ summary });
        } catch (error: any) {
          console.error('Erreur fetchSummary:', error);
        }
      },

      /**
       * Force une vérification des achievements
       */
      checkAchievements: async () => {
        set({ loading: true, error: null });

        try {
          const result = await achievementService.checkAchievements();
          
          // Si des achievements ont été débloqués, les ajouter à la file
          if (result.newlyUnlocked.length > 0) {
            const current = get().pendingUnlocks;
            set({ 
              pendingUnlocks: [...current, ...result.newlyUnlocked] 
            });
          }

          // Rafraîchir la liste des achievements
          await get().fetchAchievements();
          
          set({ loading: false });
          
          return result.newlyUnlocked;
        } catch (error: any) {
          const errorMessage = error.response?.data?.message || 
            'Erreur lors de la vérification';
          
          set({ 
            error: errorMessage, 
            loading: false 
          });
          
          console.error('Erreur checkAchievements:', error);
          return [];
        }
      },

      /**
       * Ajoute des achievements débloqués à la file d'attente
       * Utilisé par le WebSocket quand des achievements sont débloqués
       */
      addPendingUnlocks: (achievements) => {
        const current = get().pendingUnlocks;
        set({ 
          pendingUnlocks: [...current, ...achievements] 
        });
        
        // Rafraîchir les données en arrière-plan
        get().fetchAchievements();
        get().fetchSummary();
      },

      /**
       * Retire le premier achievement de la file d'attente
       * Appelé après l'animation de notification
       */
      dismissPendingUnlock: () => {
        const current = get().pendingUnlocks;
        set({ 
          pendingUnlocks: current.slice(1) 
        });
      },

      /**
       * Vide la file d'attente des achievements
       */
      clearPendingUnlocks: () => {
        set({ pendingUnlocks: [] });
      },

      /**
       * Réinitialise le store
       */
      reset: () => {
        set(initialState);
      },

      /**
       * Définit une erreur
       */
      setError: (error) => {
        set({ error });
      },
    }),
    { name: 'achievement-store' }
  )
);

// ==========================================
// Sélecteurs
// ==========================================

/**
 * Sélectionne les achievements débloqués
 */
export const selectUnlockedAchievements = (state: AchievementStore): UserAchievement[] => 
  state.achievements.filter(a => a.unlocked);

/**
 * Sélectionne les achievements verrouillés
 */
export const selectLockedAchievements = (state: AchievementStore): UserAchievement[] => 
  state.achievements.filter(a => !a.unlocked);

/**
 * Sélectionne le prochain achievement à débloquer (progression la plus avancée)
 */
export const selectNextAchievement = (state: AchievementStore): UserAchievement | null => {
  const locked = selectLockedAchievements(state);
  if (locked.length === 0) return null;
  
  return locked.reduce((best, current) => 
    current.progressPercentage > best.progressPercentage ? current : best
  );
};

/**
 * Sélectionne le premier achievement en attente de notification
 */
export const selectFirstPendingUnlock = (state: AchievementStore): UnlockedAchievement | null =>
  state.pendingUnlocks.length > 0 ? state.pendingUnlocks[0] : null;

/**
 * Sélectionne le nombre d'achievements par catégorie
 */
export const selectAchievementsByCategory = (state: AchievementStore): Record<string, UserAchievement[]> => {
  const categories: Record<string, UserAchievement[]> = {};
  
  for (const achievement of state.achievements) {
    const category = achievement.conditionType;
    if (!categories[category]) {
      categories[category] = [];
    }
    categories[category].push(achievement);
  }
  
  return categories;
};

/**
 * Sélectionne le pourcentage de complétion global
 */
export const selectCompletionPercentage = (state: AchievementStore): number => {
  if (state.achievements.length === 0) return 0;
  const unlocked = state.achievements.filter(a => a.unlocked).length;
  return Math.round((unlocked / state.achievements.length) * 100);
};

/**
 * Sélectionne le total des points
 */
export const selectTotalPoints = (state: AchievementStore): number => 
  state.achievements
    .filter(a => a.unlocked)
    .reduce((sum, a) => sum + a.points, 0);

// ==========================================
// Export par défaut
// ==========================================

export default useAchievementStore;