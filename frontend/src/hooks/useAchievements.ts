/**
 * Hook pour les achievements
 * 
 * Gère :
 * - Écoute des événements WebSocket de déblocage
 * - Chargement initial des achievements
 * - Actions sur les achievements
 * 
 * @author Wordle Multiplayer Team
 */

import { useEffect, useCallback } from 'react';
import { useAchievementStore } from '@/store/achievementStore';
import { socketOn, SocketEvents, isSocketConnected } from '@/services/socket';
import { UnlockedAchievement } from '@/services/achievement.service';

// ==========================================
// Types
// ==========================================

interface AchievementsUnlockedPayload {
  achievements: UnlockedAchievement[];
  totalPoints: number;
}

// ==========================================
// Hook
// ==========================================

/**
 * Hook pour gérer les achievements
 * 
 * @param autoFetch - Charger automatiquement les achievements au montage
 * @returns Fonctions et données des achievements
 * 
 * @example
 * ```tsx
 * function GameComponent() {
 *   const { pendingUnlock, dismissUnlock } = useAchievements(true);
 *   
 *   return (
 *     <div>
 *       {pendingUnlock && (
 *         <UnlockModal 
 *           achievement={pendingUnlock} 
 *           onClose={dismissUnlock} 
 *         />
 *       )}
 *     </div>
 *   );
 * }
 * ```
 */
export function useAchievements(autoFetch: boolean = false) {
  const {
    achievements,
    pendingUnlocks,
    loading,
    error,
    fetchAchievements,
    fetchSummary,
    checkAchievements,
    addPendingUnlocks,
    dismissPendingUnlock,
    clearPendingUnlocks,
  } = useAchievementStore();

  // Premier achievement en attente
  const pendingUnlock = pendingUnlocks.length > 0 ? pendingUnlocks[0] : null;
  const hasPendingUnlocks = pendingUnlocks.length > 0;

  // Écouter les événements WebSocket de déblocage d'achievements
  useEffect(() => {
    if (!isSocketConnected()) return;

    const cleanup = socketOn<AchievementsUnlockedPayload>(
      SocketEvents.ACHIEVEMENTS_UNLOCKED,
      (payload) => {
        console.log('[Achievements] Nouveaux achievements débloqués:', payload);
        
        if (payload.achievements && payload.achievements.length > 0) {
          addPendingUnlocks(payload.achievements);
        }
      }
    );

    return cleanup;
  }, [addPendingUnlocks]);

  // Charger les achievements au montage si autoFetch est activé
  useEffect(() => {
    if (autoFetch) {
      fetchAchievements();
    }
  }, [autoFetch, fetchAchievements]);

  // Fonction pour rafraîchir les données
  const refresh = useCallback(async () => {
    await Promise.all([
      fetchAchievements(),
      fetchSummary(),
    ]);
  }, [fetchAchievements, fetchSummary]);

  // Fonction pour forcer une vérification
  const forceCheck = useCallback(async () => {
    return checkAchievements();
  }, [checkAchievements]);

  // Fonction pour dismisser le premier unlock en attente
  const dismissUnlock = useCallback(() => {
    dismissPendingUnlock();
  }, [dismissPendingUnlock]);

  return {
    // Données
    achievements,
    loading,
    error,
    
    // Unlocks en attente
    pendingUnlocks,
    pendingUnlock,
    hasPendingUnlocks,
    
    // Actions
    refresh,
    forceCheck,
    dismissUnlock,
    clearPendingUnlocks,
  };
}

export default useAchievements;