/**
 * Service de gestion des achievements
 * 
 * Ce service gère :
 * - Vérification automatique des achievements
 * - Déblocage des achievements
 * - Récupération des achievements utilisateur
 * 
 * @author Wordle Multiplayer Team
 */

import { Repository, In } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Achievement } from '../entities/Achievement.entity';
import { UserAchievement } from '../entities/UserAchievement.entity';
import { User } from '../entities/User.entity';
import { GameParticipation } from '../entities/GameParticipation.entity';
import { Game, GameMode } from '../entities/Game.entity';
import { Friendship, FriendshipStatus } from '../entities/Friendship.entity';
import { ChatMessage } from '../entities/ChatMessage.entity';
import { logger } from '../utils/logger';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Achievement avec statut de déblocage pour un utilisateur
 */
export interface UserAchievementDTO {
  id: string;
  name: string;
  description: string;
  iconUrl: string | null;
  conditionType: string;
  conditionValue: number;
  points: number;
  unlocked: boolean;
  unlockedAt: Date | null;
  progress: number;
  progressPercentage: number;
}

/**
 * Résultat du déblocage d'un achievement
 */
export interface UnlockResult {
  achievement: Achievement;
  isNew: boolean;
  unlockedAt: Date;
}

/**
 * Résultat de la vérification des achievements
 */
export interface CheckAchievementsResult {
  newlyUnlocked: UnlockResult[];
  totalPoints: number;
}

/**
 * Contexte d'un événement de jeu pour la vérification des achievements
 */
export interface GameEventContext {
  found: boolean;
  attempts: number;
  completionTimeSeconds: number | null;
  gameMode: GameMode;
}

// ==========================================
// Types de conditions supportés
// ==========================================

type ConditionType = 
  | 'games_won'       // Nombre de victoires
  | 'games_played'    // Nombre de parties jouées
  | 'streak'          // Jours consécutifs de jeu
  | 'speed'           // Temps < X secondes
  | 'perfect_guess'   // Trouvé en 1 tentative
  | 'friends'         // Nombre d'amis
  | 'messages'        // Nombre de messages envoyés
  | 'daily_wins'      // Victoires en mode quotidien
  | 'elo';            // Niveau ELO atteint

// ==========================================
// Service Principal
// ==========================================

/**
 * Service de gestion des achievements
 * 
 * Exemple d'utilisation:
 * ```typescript
 * // Vérifier et débloquer les achievements après une partie
 * const result = await achievementService.checkAchievements(userId);
 * 
 * // Récupérer tous les achievements d'un utilisateur
 * const achievements = await achievementService.getUserAchievements(userId);
 * ```
 */
class AchievementService {
  /** Repository pour les achievements */
  private achievementRepository: Repository<Achievement>;
  
  /** Repository pour les achievements utilisateur */
  private userAchievementRepository: Repository<UserAchievement>;
  
  /** Repository pour les utilisateurs */
  private userRepository: Repository<User>;
  
  /** Repository pour les participations */
  private participationRepository: Repository<GameParticipation>;
  
  /** Repository pour les parties */
  private gameRepository: Repository<Game>;
  
  /** Repository pour les amitiés */
  private friendshipRepository: Repository<Friendship>;
  
  /** Repository pour les messages */
  private messageRepository: Repository<ChatMessage>;
  
  /** Flag d'initialisation */
  private initialized: boolean = false;

  constructor() {
    this.achievementRepository = null as unknown as Repository<Achievement>;
    this.userAchievementRepository = null as unknown as Repository<UserAchievement>;
    this.userRepository = null as unknown as Repository<User>;
    this.participationRepository = null as unknown as Repository<GameParticipation>;
    this.gameRepository = null as unknown as Repository<Game>;
    this.friendshipRepository = null as unknown as Repository<Friendship>;
    this.messageRepository = null as unknown as Repository<ChatMessage>;
  }

  /**
   * Initialise les repositories si nécessaire
   */
  private async ensureInitialized(): Promise<void> {
    if (this.initialized && this.achievementRepository && this.userAchievementRepository) {
      return;
    }

    if (!AppDataSource.isInitialized) {
      throw new Error(
        'La base de données n\'est pas initialisée. ' +
        'Appelez AppDataSource.initialize() avant d\'utiliser le AchievementService.'
      );
    }

    this.achievementRepository = AppDataSource.getRepository(Achievement);
    this.userAchievementRepository = AppDataSource.getRepository(UserAchievement);
    this.userRepository = AppDataSource.getRepository(User);
    this.participationRepository = AppDataSource.getRepository(GameParticipation);
    this.gameRepository = AppDataSource.getRepository(Game);
    this.friendshipRepository = AppDataSource.getRepository(Friendship);
    this.messageRepository = AppDataSource.getRepository(ChatMessage);
    this.initialized = true;
    
    logger.debug('AchievementService initialisé avec succès');
  }

  // ==========================================
  // Méthodes Principales
  // ==========================================

  /**
   * Vérifie et débloque tous les achievements applicables pour un utilisateur
   * 
   * @param userId - L'identifiant de l'utilisateur
   * @param context - Contexte optionnel de l'événement déclencheur
   * @returns Les achievements nouvellement débloqués
   * 
   * @example
   * ```typescript
   * // Après une partie gagnée
   * const result = await achievementService.checkAchievements(userId, {
   *   found: true,
   *   attempts: 3,
   *   completionTimeSeconds: 45,
   *   gameMode: GameMode.QUICK
   * });
   * 
   * if (result.newlyUnlocked.length > 0) {
   *   // Notifier l'utilisateur des nouveaux achievements
   *   socket.emit('achievements:unlocked', result.newlyUnlocked);
   * }
   * ```
   */
  async checkAchievements(
    userId: string, 
    context?: GameEventContext
  ): Promise<CheckAchievementsResult> {
    await this.ensureInitialized();
    
    logger.info('Vérification des achievements pour l\'utilisateur', { userId });

    try {
      // 1. Récupérer tous les achievements
      const allAchievements = await this.achievementRepository.find();
      
      // 2. Récupérer les achievements déjà débloqués
      const unlockedAchievements = await this.userAchievementRepository.find({
        where: { userId }
      });
      const unlockedIds = new Set(unlockedAchievements.map(ua => ua.achievementId));
      
      // 3. Filtrer les achievements non encore débloqués
      const lockedAchievements = allAchievements.filter(a => !unlockedIds.has(a.id));
      
      // 4. Récupérer les statistiques de l'utilisateur
      const stats = await this.getUserStats(userId);
      
      // 5. Vérifier chaque achievement
      const newlyUnlocked: UnlockResult[] = [];
      
      for (const achievement of lockedAchievements) {
        const shouldUnlock = await this.checkAchievementCondition(
          achievement, 
          stats, 
          context
        );
        
        if (shouldUnlock) {
          const result = await this.unlockAchievement(userId, achievement.id);
          newlyUnlocked.push(result);
          
          logger.info('Achievement débloqué', {
            userId,
            achievementId: achievement.id,
            achievementName: achievement.name
          });
        }
      }
      
      // 6. Calculer le total des points
      const totalPoints = newlyUnlocked.reduce(
        (sum, result) => sum + result.achievement.points, 
        0
      );
      
      return {
        newlyUnlocked,
        totalPoints
      };
      
    } catch (error) {
      logger.error('Erreur lors de la vérification des achievements', { 
        userId, 
        error 
      });
      throw error;
    }
  }

  /**
   * Débloque un achievement pour un utilisateur
   * 
   * @param userId - L'identifiant de l'utilisateur
   * @param achievementId - L'identifiant de l'achievement
   * @returns Le résultat du déblocage
   */
  async unlockAchievement(userId: string, achievementId: string): Promise<UnlockResult> {
    await this.ensureInitialized();
    
    logger.debug('Tentative de déblocage d\'achievement', { userId, achievementId });

    // 1. Vérifier si l'achievement existe
    const achievement = await this.achievementRepository.findOne({
      where: { id: achievementId }
    });
    
    if (!achievement) {
      throw new Error('Achievement non trouvé');
    }

    // 2. Vérifier si déjà débloqué
    const existing = await this.userAchievementRepository.findOne({
      where: { userId, achievementId }
    });
    
    if (existing) {
      return {
        achievement,
        isNew: false,
        unlockedAt: existing.unlockedAt
      };
    }

    // 3. Créer le déblocage
    const userAchievement = this.userAchievementRepository.create({
      userId,
      achievementId
    });
    
    await this.userAchievementRepository.save(userAchievement);
    
    logger.info('Achievement débloqué avec succès', {
      userId,
      achievementId,
      achievementName: achievement.name,
      points: achievement.points
    });

    return {
      achievement,
      isNew: true,
      unlockedAt: userAchievement.unlockedAt
    };
  }

  /**
   * Récupère tous les achievements avec le statut pour un utilisateur
   * 
   * @param userId - L'identifiant de l'utilisateur
   * @returns Liste des achievements avec progression
   */
  async getUserAchievements(userId: string): Promise<UserAchievementDTO[]> {
    await this.ensureInitialized();
    
    logger.debug('Récupération des achievements utilisateur', { userId });

    // 1. Récupérer tous les achievements
    const allAchievements = await this.achievementRepository.find();
    
    // 2. Récupérer les achievements débloqués par l'utilisateur
    const userAchievements = await this.userAchievementRepository.find({
      where: { userId },
      relations: ['achievement']
    });
    
    const unlockedMap = new Map(
      userAchievements.map(ua => [ua.achievementId, ua])
    );
    
    // 3. Récupérer les statistiques pour la progression
    const stats = await this.getUserStats(userId);
    
    // 4. Construire la liste avec progression
    const result: UserAchievementDTO[] = allAchievements.map(achievement => {
      const userAchievement = unlockedMap.get(achievement.id);
      const progress = this.calculateProgress(achievement, stats);
      
      return {
        id: achievement.id,
        name: achievement.name,
        description: achievement.description,
        iconUrl: achievement.iconUrl,
        conditionType: achievement.conditionType,
        conditionValue: achievement.conditionValue,
        points: achievement.points,
        unlocked: !!userAchievement,
        unlockedAt: userAchievement?.unlockedAt || null,
        progress,
        progressPercentage: Math.min(100, (progress / achievement.conditionValue) * 100)
      };
    });
    
    // 5. Trier: débloqués d'abord, puis par progression
    result.sort((a, b) => {
      if (a.unlocked !== b.unlocked) {
        return a.unlocked ? -1 : 1;
      }
      return b.progressPercentage - a.progressPercentage;
    });
    
    return result;
  }

  /**
   * Récupère le nombre total de points d'achievements d'un utilisateur
   * 
   * @param userId - L'identifiant de l'utilisateur
   * @returns Le total des points
   */
  async getUserTotalPoints(userId: string): Promise<number> {
    await this.ensureInitialized();
    
    const userAchievements = await this.userAchievementRepository.find({
      where: { userId },
      relations: ['achievement']
    });
    
    return userAchievements.reduce(
      (sum, ua) => sum + ua.achievement.points, 
      0
    );
  }

  /**
   * Récupère un résumé des achievements pour un utilisateur
   * 
   * @param userId - L'identifiant de l'utilisateur
   */
  async getAchievementsSummary(userId: string): Promise<{
    total: number;
    unlocked: number;
    points: number;
    recentUnlocks: UserAchievementDTO[];
  }> {
    await this.ensureInitialized();
    
    const allAchievements = await this.achievementRepository.find();
    const userAchievements = await this.userAchievementRepository.find({
      where: { userId },
      relations: ['achievement'],
      order: { unlockedAt: 'DESC' },
      take: 5
    });
    
    const stats = await this.getUserStats(userId);
    
    const recentUnlocks: UserAchievementDTO[] = userAchievements.map(ua => ({
      id: ua.achievement.id,
      name: ua.achievement.name,
      description: ua.achievement.description,
      iconUrl: ua.achievement.iconUrl,
      conditionType: ua.achievement.conditionType,
      conditionValue: ua.achievement.conditionValue,
      points: ua.achievement.points,
      unlocked: true,
      unlockedAt: ua.unlockedAt,
      progress: ua.achievement.conditionValue,
      progressPercentage: 100
    }));
    
    return {
      total: allAchievements.length,
      unlocked: userAchievements.length,
      points: userAchievements.reduce((sum, ua) => sum + ua.achievement.points, 0),
      recentUnlocks
    };
  }

  // ==========================================
  // Méthodes Privées - Vérification des Conditions
  // ==========================================

  /**
   * Récupère les statistiques d'un utilisateur pour la vérification des achievements
   */
  private async getUserStats(userId: string): Promise<{
    gamesWon: number;
    gamesPlayed: number;
    dailyWins: number;
    friendsCount: number;
    messagesCount: number;
    elo: number;
    currentStreak: number;
    fastestGame: number | null;
    hasPerfectGuess: boolean;
  }> {
    // Récupérer l'utilisateur pour l'ELO
    const user = await this.userRepository.findOne({ where: { id: userId } });
    
    // Récupérer les participations
    const participations = await this.participationRepository.find({
      where: { userId },
      relations: ['game']
    });
    
    const gamesWon = participations.filter(p => p.found).length;
    const gamesPlayed = participations.length;
    
    // Victoires quotidiennes
    const dailyWins = participations.filter(
      p => p.found && p.game?.gameMode === GameMode.DAILY
    ).length;
    
    // Plus rapide partie (seulement les gagnées)
    const completionTimes = participations
      .filter(p => p.found && p.completionTimeSeconds !== null)
      .map(p => p.completionTimeSeconds as number);
    const fastestGame = completionTimes.length > 0 
      ? Math.min(...completionTimes) 
      : null;
    
    // Vérifier si a eu un perfect guess (trouvé en 1 tentative)
    const hasPerfectGuess = participations.some(
      p => p.found && p.attempts === 1
    );
    
    // Nombre d'amis
    const friendsCount = await this.friendshipRepository.count({
      where: [
        { userId, status: FriendshipStatus.ACCEPTED },
        { friendId: userId, status: FriendshipStatus.ACCEPTED }
      ]
    });
    
    // Nombre de messages
    const messagesCount = await this.messageRepository.count({
      where: { userId }
    });
    
    // Calculer le streak (jours consécutifs)
    const currentStreak = await this.calculateCurrentStreak(userId, participations);
    
    return {
      gamesWon,
      gamesPlayed,
      dailyWins,
      friendsCount,
      messagesCount,
      elo: user?.eloRating || 1000,
      currentStreak,
      fastestGame,
      hasPerfectGuess
    };
  }

  /**
   * Calcule le streak actuel (jours consécutifs de jeu)
   */
  private async calculateCurrentStreak(
    userId: string, 
    participations: GameParticipation[]
  ): Promise<number> {
    if (participations.length === 0) return 0;
    
    // Trier par date de jeu décroissante
    const sortedDates = participations
      .filter(p => p.joinedAt)
      .map(p => new Date(p.joinedAt).toDateString())
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime());
    
    // Supprimer les doublons (plusieurs parties le même jour)
    const uniqueDates = [...new Set(sortedDates)];
    
    if (uniqueDates.length === 0) return 0;
    
    // Vérifier si le dernier jour de jeu est aujourd'hui ou hier
    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();
    
    if (uniqueDates[0] !== today && uniqueDates[0] !== yesterday) {
      return 0; // Le streak est cassé
    }
    
    // Compter les jours consécutifs
    let streak = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const currentDate = new Date(uniqueDates[i - 1]);
      const previousDate = new Date(uniqueDates[i]);
      
      const diffDays = Math.floor(
        (currentDate.getTime() - previousDate.getTime()) / 86400000
      );
      
      if (diffDays === 1) {
        streak++;
      } else {
        break;
      }
    }
    
    return streak;
  }

  /**
   * Vérifie si une condition d'achievement est remplie
   */
  private async checkAchievementCondition(
    achievement: Achievement,
    stats: {
      gamesWon: number;
      gamesPlayed: number;
      dailyWins: number;
      friendsCount: number;
      messagesCount: number;
      elo: number;
      currentStreak: number;
      fastestGame: number | null;
      hasPerfectGuess: boolean;
    },
    context?: GameEventContext
  ): Promise<boolean> {
    const { conditionType, conditionValue } = achievement;
    
    switch (conditionType as ConditionType) {
      case 'games_won':
        return stats.gamesWon >= conditionValue;
        
      case 'games_played':
        return stats.gamesPlayed >= conditionValue;
        
      case 'daily_wins':
        return stats.dailyWins >= conditionValue;
        
      case 'streak':
        return stats.currentStreak >= conditionValue;
        
      case 'speed':
        // Vérifier si le contexte actuel ou l'historique contient un temps assez rapide
        if (context?.found && context.completionTimeSeconds !== null) {
          if (context.completionTimeSeconds <= conditionValue) {
            return true;
          }
        }
        return stats.fastestGame !== null && stats.fastestGame <= conditionValue;
        
      case 'perfect_guess':
        // Vérifier le contexte actuel ou l'historique
        if (context?.found && context.attempts === 1) {
          return true;
        }
        return stats.hasPerfectGuess;
        
      case 'friends':
        return stats.friendsCount >= conditionValue;
        
      case 'messages':
        return stats.messagesCount >= conditionValue;
        
      case 'elo':
        return stats.elo >= conditionValue;
        
      default:
        logger.warn('Type de condition d\'achievement inconnu', { 
          conditionType,
          achievementId: achievement.id 
        });
        return false;
    }
  }

  /**
   * Calcule la progression actuelle vers un achievement
   */
  private calculateProgress(
    achievement: Achievement,
    stats: {
      gamesWon: number;
      gamesPlayed: number;
      dailyWins: number;
      friendsCount: number;
      messagesCount: number;
      elo: number;
      currentStreak: number;
      fastestGame: number | null;
      hasPerfectGuess: boolean;
    }
  ): number {
    const { conditionType, conditionValue } = achievement;
    
    switch (conditionType as ConditionType) {
      case 'games_won':
        return Math.min(stats.gamesWon, conditionValue);
        
      case 'games_played':
        return Math.min(stats.gamesPlayed, conditionValue);
        
      case 'daily_wins':
        return Math.min(stats.dailyWins, conditionValue);
        
      case 'streak':
        return Math.min(stats.currentStreak, conditionValue);
        
      case 'speed':
        // Pour la vitesse, on montre le temps le plus rapide
        // Si atteint, on retourne conditionValue (100%)
        if (stats.fastestGame !== null && stats.fastestGame <= conditionValue) {
          return conditionValue;
        }
        // Sinon on montre la progression inverse (plus c'est bas, mieux c'est)
        if (stats.fastestGame !== null) {
          return Math.max(0, conditionValue - (stats.fastestGame - conditionValue));
        }
        return 0;
        
      case 'perfect_guess':
        return stats.hasPerfectGuess ? 1 : 0;
        
      case 'friends':
        return Math.min(stats.friendsCount, conditionValue);
        
      case 'messages':
        return Math.min(stats.messagesCount, conditionValue);
        
      case 'elo':
        return Math.min(stats.elo, conditionValue);
        
      default:
        return 0;
    }
  }

  // ==========================================
  // Méthodes Utilitaires
  // ==========================================

  /**
   * Vérifie les achievements après un événement spécifique
   * Wrapper pratique pour appeler après différents événements
   */
  async checkAfterGameEnd(
    userId: string,
    participation: GameParticipation,
    game: Game
  ): Promise<CheckAchievementsResult> {
    const context: GameEventContext = {
      found: participation.found,
      attempts: participation.attempts,
      completionTimeSeconds: participation.completionTimeSeconds,
      gameMode: game.gameMode
    };
    
    return this.checkAchievements(userId, context);
  }

  /**
   * Vérifie les achievements liés aux amis
   */
  async checkAfterFriendshipChange(userId: string): Promise<CheckAchievementsResult> {
    return this.checkAchievements(userId);
  }

  /**
   * Vérifie les achievements liés aux messages
   */
  async checkAfterMessage(userId: string): Promise<CheckAchievementsResult> {
    return this.checkAchievements(userId);
  }
}

// ==========================================
// Export
// ==========================================

/** Instance singleton du service d'achievements */
export const achievementService = new AchievementService();

/** Export par défaut pour compatibilité */
export default achievementService;