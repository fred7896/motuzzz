/**
 * Composant de notification global des achievements
 * 
 * Ce composant doit être placé dans le layout principal
 * pour afficher les notifications de déblocage d'achievements
 * partout dans l'application.
 * 
 * @author Wordle Multiplayer Team
 */

import React from 'react';
import { useAchievements } from '@/hooks/useAchievements';
import { UnlockModal } from './index';

/**
 * Affiche les modaux de déblocage d'achievements
 * 
 * @example
 * ```tsx
 * // Dans MainLayout.tsx
 * function MainLayout() {
 *   return (
 *     <div>
 *       <Header />
 *       <main><Outlet /></main>
 *       <AchievementNotifier />
 *     </div>
 *   );
 * }
 * ```
 */
const AchievementNotifier: React.FC = () => {
  const { pendingUnlock, dismissUnlock } = useAchievements();

  return (
    <UnlockModal
      achievement={pendingUnlock}
      onClose={dismissUnlock}
      autoCloseDelay={5000}
      playSound={false}
    />
  );
};

export default AchievementNotifier;