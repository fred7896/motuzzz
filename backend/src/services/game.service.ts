/**
 * Service de gestion des parties de Wordle multijoueur
 * 
 * Ce service gère l'ensemble du cycle de vie d'une partie :
 * - Création de parties (daily, quick, tournament)
 * - Gestion des participants
 * - Soumission et validation des tentatives
 * - Calcul des scores et classements
 * - Synchronisation avec le cache Redis
 * 
 * @author Wordle Multiplayer Team
 */

import { Repository, In } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Game, GameMode, GameStatus } from '../entities/Game.entity';
import { GameParticipation } from '../entities/GameParticipation.entity';
import { User } from '../entities/User.entity';
import wordService, { LetterStatus } from './word.service';
import cacheService from './cache.service';
import { logger } from '../utils/logger';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Options pour la création d'une nouvelle partie
 */
export interface CreateGameOptions {
  /** Mode de jeu: daily (mot du jour), quick (partie rapide), tournament */
  mode: 'daily' | 'quick' | 'tournament';
  /** Partie privée avec code d'accès */
  isPrivate?: boolean;
  /** Nombre maximum de joueurs (défaut: 100) */
  maxPlayers?: number;
  /** Longueur du mot à deviner (défaut: 5) - ignoré si randomLength est true */
  wordLength?: number;
  /** Créateur de la partie (optionnel) */
  creatorId?: string;
  /** Nombre de mots à deviner (défaut: 1) */
  wordCount?: number;
  /** Longueur aléatoire des mots (4-10 lettres) */
  randomLength?: boolean;
  /** Nombre maximum de tentatives par mot (défaut: 6) */
  maxAttempts?: number;
}

/**
 * Résultat d'une tentative de devinette
 */
export interface GuessResult {
  /** Indique si la tentative est valide (mot existant, partie active, etc.) */
  valid: boolean;
  /** Résultat de comparaison lettre par lettre */
  result?: LetterStatus[];
  /** Indique si le mot a été trouvé */
  found?: boolean;
  /** Message d'erreur si la tentative n'est pas valide */
  message?: string;
  /** Nombre de tentatives restantes */
  attemptsRemaining?: number;
  /** Score obtenu (si le mot est trouvé) */
  score?: number;
  /** Multi-mots: indique si le joueur passe au mot suivant */
  movedToNextWord?: boolean;
  /** Multi-mots: index du mot actuel */
  currentWordIndex?: number;
  /** Multi-mots: nombre de mots trouvés */
  wordsFound?: number;
  /** Multi-mots: nombre total de mots dans la partie */
  totalWords?: number;
  /** Multi-mots: longueur du prochain mot (si passage au suivant) */
  nextWordLength?: number;
  /** Multi-mots: première lettre du prochain mot (si passage au suivant) */
  nextWordFirstLetter?: string;
}

/**
 * Informations d'un participant dans les résultats
 */
export interface ParticipantResult {
  rank: number | null;
  user: {
    id: string;
    username: string;
    nickname: string | null;
    avatarUrl: string | null;
    eloRating?: number;
  };
  score: number;
  eloChange?: number | null;
  attempts: number;
  completionTime: number | null;
  found: boolean;
  guesses: string[];
}

/**
 * Résultats complets d'une partie
 */
export interface GameResults {
  game: Game | null;
  rankings: ParticipantResult[];
  word?: string;
  words?: string[];
}

/**
 * État d'une partie pour le WebSocket
 */
export interface GameState {
  gameId: string;
  status: GameStatus;
  playersCount: number;
  startedAt: Date | null;
  wordLength: number;
}

// ==========================================
// Configuration
// ==========================================

/**
 * Configuration du système de score
 */
const SCORE_CONFIG = {
  /** Score de base pour avoir trouvé le mot */
  BASE_SCORE: 10000,
  /** Pénalité par seconde de jeu */
  TIME_PENALTY_PER_SECOND: 10,
  /** Pénalité par tentative utilisée */
  ATTEMPT_PENALTY: 500,
  /** Seuils pour les bonus de vitesse (en secondes) */
  SPEED_BONUS_THRESHOLDS: [
    { maxTime: 30, bonus: 1000 },
    { maxTime: 60, bonus: 500 },
    { maxTime: 90, bonus: 250 },
  ],
  /** Bonus pour l'efficacité (nombre de tentatives) */
  EFFICIENCY_BONUS: {
    1: 2000, // Trouvé du premier coup
    2: 1000, // Trouvé en 2 tentatives
    3: 500,  // Trouvé en 3 tentatives
  } as Record<number, number>,
  /** Multiplicateur pour les mots longs (>= 7 lettres) */
  LONG_WORD_MULTIPLIER: 1.5,
  /** Nombre maximum de tentatives */
  MAX_ATTEMPTS: 6,
};

/**
 * Configuration des codes de room
 */
const ROOM_CODE_CONFIG = {
  /** Longueur du code de room */
  LENGTH: 8,
  /** Caractères utilisés pour générer le code */
  CHARSET: 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', // Sans I, O, 0, 1 pour éviter la confusion
};

// ==========================================
// Service Principal
// ==========================================

/**
 * Service de gestion des parties
 * 
 * Exemple d'utilisation:
 * ```typescript
 * // Créer une partie rapide
 * const game = await gameService.createGame({ mode: 'quick' });
 * 
 * // Un joueur rejoint
 * const participation = await gameService.joinGame(game.id, userId);
 * 
 * // Démarrer la partie
 * await gameService.startGame(game.id);
 * 
 * // Soumettre une tentative
 * const result = await gameService.submitGuess(game.id, userId, 'AVION');
 * ```
 */
class GameService {
  /** Repository pour les parties */
  private gameRepository: Repository<Game>;
  
  /** Repository pour les participations */
  private participationRepository: Repository<GameParticipation>;
  
  /** Repository pour les utilisateurs */
  private userRepository: Repository<User>;
  
  /** Flag d'initialisation */
  private initialized: boolean = false;

  /**
   * Constructeur du service
   * Les repositories seront initialisés de manière lazy
   */
  constructor() {
    this.gameRepository = null as unknown as Repository<Game>;
    this.participationRepository = null as unknown as Repository<GameParticipation>;
    this.userRepository = null as unknown as Repository<User>;
  }

  /**
   * Initialise les repositories si nécessaire
   * Cette méthode est appelée automatiquement avant chaque opération
   * 
   * @throws Error si la base de données n'est pas initialisée
   */
  private async ensureInitialized(): Promise<void> {
    if (this.initialized && this.gameRepository && this.participationRepository) {
      return;
    }

    if (!AppDataSource.isInitialized) {
      throw new Error(
        'La base de données n\'est pas initialisée. ' +
        'Appelez AppDataSource.initialize() avant d\'utiliser le GameService.'
      );
    }

    this.gameRepository = AppDataSource.getRepository(Game);
    this.participationRepository = AppDataSource.getRepository(GameParticipation);
    this.userRepository = AppDataSource.getRepository(User);
    this.initialized = true;
    
    logger.debug('GameService initialisé avec succès');
  }

  // ==========================================
  // Création et Gestion des Parties
  // ==========================================

  /**
   * Crée une nouvelle partie de Wordle multijoueur
   * 
   * Le mot est sélectionné selon le mode de jeu :
   * - daily: utilise le mot du jour (même pour tous les joueurs)
   * - quick/tournament: mot aléatoire
   * 
   * @param options - Options de création de la partie
   * @returns La partie créée
   * @throws Error si la création échoue
   * 
   * @example
   * ```typescript
   * // Partie publique rapide
   * const quickGame = await gameService.createGame({ mode: 'quick' });
   * 
   * // Partie privée avec 4 joueurs max
   * const privateGame = await gameService.createGame({
   *   mode: 'quick',
   *   isPrivate: true,
   *   maxPlayers: 4
   * });
   * 
   * // Partie avec mot de 6 lettres
   * const longWordGame = await gameService.createGame({
   *   mode: 'quick',
   *   wordLength: 6
   * });
   * ```
   */
  async createGame(options: CreateGameOptions): Promise<Game> {
    await this.ensureInitialized();

    const wordCount = options.wordCount || 1;

    logger.info('Création d\'une nouvelle partie', {
      mode: options.mode,
      isPrivate: options.isPrivate,
      maxPlayers: options.maxPlayers,
      wordCount,
      randomLength: options.randomLength
    });

    try {
      // 1. Générer les mots selon le mode de jeu
      const words: string[] = [];

      for (let i = 0; i < wordCount; i++) {
        let word: string;
        let wordLength: number;

        if (options.mode === 'daily') {
          // Mode daily: utilise le mot du jour
          const dailyWord = await wordService.getDailyWord();
          word = dailyWord.word;
        } else {
          // Mode quick ou tournament: mot aléatoire
          if (options.randomLength) {
            // Longueur aléatoire entre 4 et 10
            wordLength = Math.floor(Math.random() * 7) + 4; // 4-10
          } else {
            wordLength = options.wordLength || 5;
          }
          const randomWord = await wordService.getRandomWord(wordLength);
          word = randomWord.word;
        }

        words.push(word.toUpperCase());
        logger.debug(`Mot ${i + 1}/${wordCount} généré`, { wordLength: word.length });
      }

      // 2. Convertir le mode string en enum
      const gameMode = this.convertToGameMode(options.mode);

      // 3. Créer l'entité de partie
      const game = this.gameRepository.create({
        word: words[0], // Premier mot pour compatibilité
        words: wordCount > 1 ? words : null, // Tableau complet si multi-mots
        wordCount,
        maxAttempts: options.maxAttempts ?? 6,
        gameMode,
        isPrivate: options.isPrivate ?? false,
        roomCode: options.isPrivate ? this.generateRoomCode() : null,
        maxPlayers: options.maxPlayers ?? 100,
        createdBy: options.creatorId || null,
        status: GameStatus.WAITING,
        startedAt: null,
        endedAt: null,
      });

      // 4. Sauvegarder en base de données
      const savedGame = await this.gameRepository.save(game);

      logger.info('Partie créée avec succès', {
        gameId: savedGame.id,
        roomCode: savedGame.roomCode,
        wordCount,
        maxAttempts: savedGame.maxAttempts,
        wordLengths: words.map(w => w.length),
      });

      // 5. Mettre en cache pour un accès rapide
      await this.cacheGameState(savedGame);

      return savedGame;
      
    } catch (error) {
      logger.error('Erreur lors de la création de la partie', { error, options });
      throw new Error(
        `Impossible de créer la partie: ${error instanceof Error ? error.message : 'Erreur inconnue'}`
      );
    }
  }

  /**
   * Convertit une chaîne de mode en enum GameMode
   * @param mode - Le mode en chaîne
   * @returns L'enum correspondant
   */
  private convertToGameMode(mode: 'daily' | 'quick' | 'tournament'): GameMode {
    switch (mode) {
      case 'daily':
        return GameMode.DAILY;
      case 'quick':
        return GameMode.QUICK;
      case 'tournament':
        return GameMode.TOURNAMENT;
      default:
        return GameMode.QUICK;
    }
  }

  /**
   * Permet à un joueur de rejoindre une partie
   * 
   * Vérifie plusieurs conditions :
   * - La partie existe
   * - La partie est en attente (pas encore commencée)
   * - Le joueur n'est pas déjà dans la partie
   * - La partie n'est pas pleine
   * 
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant du joueur
   * @returns La participation créée ou existante
   * @throws Error si le joueur ne peut pas rejoindre
   * 
   * @example
   * ```typescript
   * try {
   *   const participation = await gameService.joinGame(gameId, userId);
   *   console.log('Joueur a rejoint la partie');
   * } catch (error) {
   *   console.error('Impossible de rejoindre:', error.message);
   * }
   * ```
   */
  async joinGame(gameId: string, userId: string): Promise<GameParticipation> {
    await this.ensureInitialized();
    
    logger.debug('Tentative de rejoindre une partie', { gameId, userId });

    // 1. Vérifier que la partie existe
    const game = await this.gameRepository.findOne({ 
      where: { id: gameId } 
    });
    
    if (!game) {
      logger.warn('Partie non trouvée', { gameId });
      throw new Error('Partie non trouvée');
    }

    // 2. Vérifier si le joueur est déjà dans la partie (avant de vérifier le statut)
    const existingParticipation = await this.participationRepository.findOne({
      where: { gameId, userId }
    });

    if (existingParticipation) {
      logger.debug('Le joueur est déjà dans la partie (reconnexion)', { gameId, userId, status: game.status });
      return existingParticipation;
    }

    // 3. Si le joueur n'est pas déjà dans la partie, vérifier que la partie est en attente
    if (game.status !== GameStatus.WAITING) {
      logger.warn('La partie a déjà commencé et le joueur n\'y participe pas', { gameId, status: game.status, userId });
      throw new Error('La partie a déjà commencé ou est terminée');
    }

    // 4. Vérifier le nombre de joueurs
    const currentPlayerCount = await this.participationRepository.count({ 
      where: { gameId } 
    });
    
    if (currentPlayerCount >= game.maxPlayers) {
      logger.warn('Partie pleine', { gameId, maxPlayers: game.maxPlayers });
      throw new Error('La partie est pleine');
    }

    // 5. Vérifier que l'utilisateur existe
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      logger.warn('Utilisateur non trouvé', { userId });
      throw new Error('Utilisateur non trouvé');
    }

    // 6. Créer la participation
    try {
      const participation = this.participationRepository.create({
        gameId,
        userId,
        attempts: 0,
        found: false,
        score: 0,
        rank: null,
        guesses: [],
        finishedAt: null,
        completionTimeSeconds: null,
      });

      const savedParticipation = await this.participationRepository.save(participation);
      
      logger.info('Joueur a rejoint la partie', {
        gameId,
        userId,
        totalPlayers: currentPlayerCount + 1
      });

      // 7. Mettre à jour le cache
      await this.updateCachedPlayersCount(gameId);

      return savedParticipation;
    } catch (error: any) {
      // Gérer le cas où une participation a été créée en parallèle (race condition)
      if (error.code === 'ER_DUP_ENTRY' || error.message.includes('Duplicate entry')) {
        logger.warn('Participation déjà existante détectée lors de la création (race condition)', { gameId, userId });
        const existing = await this.participationRepository.findOne({
          where: { gameId, userId }
        });
        if (existing) {
          return existing;
        }
      }
      throw error;
    }
  }

  /**
   * Démarre une partie (change son statut à 'active')
   * 
   * Cette méthode est généralement appelée par le système WebSocket
   * lorsque les conditions de démarrage sont remplies.
   * 
   * @param gameId - L'identifiant de la partie
   * @returns La partie mise à jour
   * @throws Error si la partie ne peut pas être démarrée
   * 
   * @example
   * ```typescript
   * const startedGame = await gameService.startGame(gameId);
   * // Diffuser l'événement via WebSocket
   * socket.to(gameId).emit('game:started', { startedAt: startedGame.startedAt });
   * ```
   */
  async startGame(gameId: string): Promise<Game> {
    await this.ensureInitialized();
    
    logger.info('Démarrage de la partie', { gameId });

    // 1. Récupérer la partie
    const game = await this.gameRepository.findOne({ 
      where: { id: gameId } 
    });
    
    if (!game) {
      logger.warn('Partie non trouvée pour le démarrage', { gameId });
      throw new Error('Partie non trouvée');
    }

    // 2. Vérifier le statut
    if (game.status !== GameStatus.WAITING) {
      logger.warn('Tentative de démarrer une partie non en attente', { 
        gameId, 
        currentStatus: game.status 
      });
      throw new Error(`La partie ne peut pas être démarrée (statut actuel: ${game.status})`);
    }

    // 3. Vérifier qu'il y a au moins un joueur
    const playerCount = await this.participationRepository.count({ 
      where: { gameId } 
    });
    
    if (playerCount === 0) {
      logger.warn('Tentative de démarrer une partie sans joueurs', { gameId });
      throw new Error('Impossible de démarrer une partie sans joueurs');
    }

    // 4. Mettre à jour le statut et la date de début
    game.status = GameStatus.ACTIVE;
    game.startedAt = new Date();
    
    const updatedGame = await this.gameRepository.save(game);
    
    logger.info('Partie démarrée avec succès', { 
      gameId, 
      startedAt: updatedGame.startedAt,
      playerCount 
    });

    // 5. Mettre à jour le cache
    await this.cacheGameState(updatedGame);

    return updatedGame;
  }

  // ==========================================
  // Soumission des Tentatives
  // ==========================================

  /**
   * Soumet une tentative de devinette pour un joueur
   * 
   * Processus de validation :
   * 1. Vérifier que la partie est active
   * 2. Vérifier que le joueur participe
   * 3. Vérifier que le joueur n'a pas déjà trouvé
   * 4. Vérifier le nombre de tentatives
   * 5. Valider le mot dans le dictionnaire
   * 6. Comparer avec le mot cible
   * 7. Mettre à jour la participation
   * 8. Vérifier si la partie est terminée
   * 
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant du joueur
   * @param guess - Le mot proposé
   * @returns Le résultat de la tentative
   * 
   * @example
   * ```typescript
   * const result = await gameService.submitGuess(gameId, userId, 'AVION');
   * 
   * if (result.valid) {
   *   if (result.found) {
   *     console.log('Bravo! Score:', result.score);
   *   } else {
   *     console.log('Résultat:', result.result);
   *     // ['correct', 'absent', 'present', 'correct', 'absent']
   *   }
   * } else {
   *   console.log('Erreur:', result.message);
   * }
   * ```
   */
  async submitGuess(gameId: string, userId: string, guess: string): Promise<GuessResult> {
    await this.ensureInitialized();
    
    // Normaliser le mot (majuscules, sans espaces)
    const normalizedGuess = guess.toUpperCase().trim();
    
    logger.debug('Soumission d\'une tentative', { gameId, userId, guess: normalizedGuess });

    try {
      // 1. Récupérer la partie
      const game = await this.gameRepository.findOne({ 
        where: { id: gameId } 
      });
      
      if (!game) {
        return { 
          valid: false, 
          message: 'Partie non trouvée' 
        };
      }

      // 2. Vérifier que la partie est active
      if (game.status !== GameStatus.ACTIVE) {
        return { 
          valid: false, 
          message: `La partie n'est pas active (statut: ${game.status})` 
        };
      }

      // 3. Récupérer la participation du joueur
      const participation = await this.participationRepository.findOne({
        where: { gameId, userId }
      });

      if (!participation) {
        return {
          valid: false,
          message: 'Vous ne participez pas à cette partie'
        };
      }

      // 4. Vérifier si le joueur est éliminé
      if (participation.isEliminated) {
        return {
          valid: false,
          message: 'Vous avez été éliminé de cette partie'
        };
      }

      // 5. Déterminer le mot actuel (multi-mots ou mot unique)
      const currentWordIndex = participation.currentWordIndex;
      const words = game.words || [game.word];
      const currentWord = words[currentWordIndex];

      if (!currentWord) {
        // Le joueur a terminé tous les mots
        return {
          valid: false,
          message: 'Vous avez terminé tous les mots de cette partie!'
        };
      }

      // 6. Vérifier le nombre de tentatives pour ce mot
      if (participation.attempts >= game.maxAttempts) {
        // Joueur éliminé pour ce mot
        participation.isEliminated = true;
        await this.participationRepository.save(participation);

        return {
          valid: false,
          message: `Nombre maximum de tentatives atteint (${game.maxAttempts}). Vous êtes éliminé.`
        };
      }

      // 7. Vérifier la longueur du mot
      if (normalizedGuess.length !== currentWord.length) {
        return {
          valid: false,
          message: `Le mot doit contenir ${currentWord.length} lettres`
        };
      }

      // 8. Valider le mot dans le dictionnaire
      const isValidWord = await wordService.isValidWord(normalizedGuess);

      if (!isValidWord) {
        return {
          valid: false,
          message: 'Ce mot n\'existe pas dans le dictionnaire'
        };
      }

      // 9. Comparer avec le mot cible
      const comparison = wordService.compareGuess(normalizedGuess, currentWord);
      const found = comparison.isCorrect;

      // 10. Mettre à jour la participation
      participation.attempts += 1;
      participation.guesses = [...participation.guesses, normalizedGuess];

      let score = 0;
      let movedToNextWord = false;

      // Vérifier si le joueur vient d'épuiser ses tentatives sans trouver le mot
      if (!found && participation.attempts >= game.maxAttempts) {
        // Joueur éliminé
        participation.isEliminated = true;
        participation.finishedAt = new Date();

        logger.info('Joueur éliminé (tentatives épuisées)', {
          gameId,
          userId,
          attempts: participation.attempts,
          maxAttempts: game.maxAttempts,
          currentWordIndex,
          wordsFound: participation.wordsFound
        });
      }

      if (found) {
        // Mot trouvé !
        participation.wordsFound += 1;

        // Vérifier s'il reste des mots
        if (currentWordIndex + 1 < words.length) {
          // Passer au mot suivant
          participation.currentWordIndex += 1;
          participation.attempts = 0; // Réinitialiser les tentatives pour le nouveau mot
          movedToNextWord = true;

          logger.info('Mot trouvé, passage au suivant', {
            gameId,
            userId,
            wordIndex: currentWordIndex,
            nextWordIndex: participation.currentWordIndex,
            wordsFound: participation.wordsFound,
            totalWords: words.length
          });
        } else {
          // Tous les mots trouvés ! Le joueur a terminé
          const completionTime = game.startedAt
            ? Math.floor((Date.now() - game.startedAt.getTime()) / 1000)
            : 0;

          // Calculer le nombre TOTAL de tentatives (toutes les guesses)
          const totalAttempts = participation.guesses.length;

          // Calculer le score basé sur tous les mots
          score = this.calculateScore(
            totalAttempts,  // Utiliser le total, pas seulement le dernier mot
            completionTime,
            currentWord.length
          );

          participation.found = true;
          participation.completionTimeSeconds = completionTime;
          participation.finishedAt = new Date();
          participation.score = score;

          logger.info('Tous les mots trouvés!', {
            gameId,
            userId,
            wordsFound: participation.wordsFound,
            totalAttempts,
            totalTime: completionTime,
            score
          });
        }
      }

      await this.participationRepository.save(participation);

      // 10. Mettre à jour les statistiques du mot quotidien si applicable
      if (game.gameMode === GameMode.DAILY) {
        const dateStr = game.createdAt.toISOString().split('T')[0];
        // On met à jour les stats uniquement quand le joueur a fini (trouvé ou max attempts)
        if (found || participation.attempts >= game.maxAttempts) {
          await wordService.updateDailyWordStats(dateStr, found);
        }
      }

      // 11. Vérifier si la partie est terminée
      try {
        logger.info('Avant checkGameCompletion', { gameId });
        await this.checkGameCompletion(gameId);
        logger.info('Après checkGameCompletion', { gameId });
      } catch (error) {
        logger.error('Erreur dans checkGameCompletion', { gameId, error });
      }

      // 12. Retourner le résultat
      const attemptsRemaining = game.maxAttempts - participation.attempts;

      const response = {
        valid: true,
        result: comparison.statuses,
        found,
        attemptsRemaining,
        score: found && !movedToNextWord ? score : undefined,
        // Informations multi-mots
        movedToNextWord,
        currentWordIndex: participation.currentWordIndex,
        wordsFound: participation.wordsFound,
        totalWords: words.length,
        nextWordLength: movedToNextWord && words[participation.currentWordIndex]
          ? words[participation.currentWordIndex].length
          : undefined,
        nextWordFirstLetter: movedToNextWord && words[participation.currentWordIndex]
          ? words[participation.currentWordIndex][0]
          : undefined,
      };

      logger.info('[submitGuess] Response:', response);

      return response;
      
    } catch (error) {
      logger.error('Erreur lors de la soumission de la tentative', { 
        gameId, 
        userId, 
        guess: normalizedGuess, 
        error 
      });
      
      return { 
        valid: false, 
        message: 'Une erreur est survenue lors du traitement de votre tentative' 
      };
    }
  }

  /**
   * Calcule le score d'un joueur basé sur ses performances
   * 
   * Formule de calcul :
   * - Score de base: 10000 points
   * - Pénalité temps: -10 points par seconde
   * - Pénalité tentatives: -500 points par tentative
   * - Bonus vitesse: +1000 si < 30s, +500 si < 60s, +250 si < 90s
   * - Bonus efficacité: +2000 si 1 tentative, +1000 si 2, +500 si 3
   * - Multiplicateur: x1.5 pour les mots de 7+ lettres
   * 
   * @param attempts - Nombre de tentatives utilisées
   * @param timeSeconds - Temps de complétion en secondes
   * @param wordLength - Longueur du mot
   * @returns Le score calculé (minimum 0)
   */
  private calculateScore(attempts: number, timeSeconds: number, wordLength: number): number {
    // Score de base
    let score = SCORE_CONFIG.BASE_SCORE;

    // Pénalité temps (seul critère important pour le classement multijoueur)
    const timePenalty = timeSeconds * SCORE_CONFIG.TIME_PENALTY_PER_SECOND;
    score -= timePenalty;

    // Bonus vitesse
    let speedBonus = 0;
    for (const threshold of SCORE_CONFIG.SPEED_BONUS_THRESHOLDS) {
      if (timeSeconds < threshold.maxTime) {
        speedBonus = threshold.bonus;
        break;
      }
    }
    score += speedBonus;

    // Multiplicateur pour mots longs
    const multiplier = wordLength >= 7
      ? SCORE_CONFIG.LONG_WORD_MULTIPLIER
      : 1.0;

    score *= multiplier;

    // Le score ne peut pas être négatif
    const finalScore = Math.max(0, Math.round(score));

    logger.debug('Score calculé', {
      attempts,
      timeSeconds,
      wordLength,
      timePenalty,
      speedBonus,
      multiplier,
      finalScore,
    });

    return finalScore;
  }

  // ==========================================
  // Gestion de la Fin de Partie
  // ==========================================

  /**
   * Vérifie si une partie est terminée et calcule les classements
   * 
   * Une partie est terminée quand tous les participants ont :
   * - Trouvé le mot, OU
   * - Utilisé toutes leurs tentatives
   * 
   * @param gameId - L'identifiant de la partie
   */
  private async checkGameCompletion(gameId: string): Promise<void> {
    logger.info('=== DEBUT checkGameCompletion ===', { gameId });
    logger.debug('Vérification de la fin de partie', { gameId });

    // Récupérer la partie
    logger.info('Recherche de la partie', { gameId });
    const game = await this.gameRepository.findOne({ where: { id: gameId } });
    if (!game) {
      logger.warn('Partie non trouvée', { gameId });
      return;
    }

    // Récupérer toutes les participations
    const allParticipations = await this.participationRepository.find({
      where: { gameId }
    });

    if (allParticipations.length === 0) {
      logger.warn('Aucune participation trouvée pour la partie', { gameId });
      return;
    }

    // Dédupliquer les participations par userId (garder la plus récente/avancée)
    const participationsMap = new Map<string, any>();
    allParticipations.forEach(p => {
      const existing = participationsMap.get(p.userId);
      if (!existing) {
        participationsMap.set(p.userId, p);
      } else {
        // Garder la participation la plus avancée (plus de mots trouvés ou plus de tentatives)
        if (p.wordsFound > existing.wordsFound ||
            (p.wordsFound === existing.wordsFound && p.attempts > existing.attempts)) {
          participationsMap.set(p.userId, p);
        }
      }
    });

    const participations = Array.from(participationsMap.values());

    logger.info('Participations après déduplication', {
      gameId,
      avant: allParticipations.length,
      après: participations.length,
    });

    // Vérifier si tous les joueurs ont terminé
    // Un joueur a terminé s'il a trouvé tous les mots OU s'il est éliminé
    logger.info('Vérification participations', {
      gameId,
      participations: participations.map(p => ({
        userId: p.userId,
        found: p.found,
        isEliminated: p.isEliminated,
        wordsFound: p.wordsFound,
        attempts: p.attempts,
      })),
    });

    const allFinished = participations.every(p =>
      p.found || p.isEliminated
    );

    if (!allFinished) {
      logger.debug('Partie non terminée, joueurs en cours', {
        gameId,
        total: participations.length,
        finished: participations.filter(p => p.found || p.isEliminated).length,
        active: participations.filter(p => !p.found && !p.isEliminated).length,
      });
      return;
    }

    logger.info('Tous les joueurs ont terminé, finalisation de la partie', { gameId });

    // Calculer les classements
    await this.calculateRankings(gameId, participations);

    // Calculer et mettre à jour les scores ELO
    await this.calculateEloRatings(gameId, participations);

    // Marquer la partie comme terminée
    await this.gameRepository.update(gameId, {
      status: GameStatus.FINISHED,
      endedAt: new Date(),
    });

    // Supprimer du cache des parties actives
    await cacheService.deleteActiveGame(gameId);

    logger.info('Partie terminée', { gameId });
  }

  /**
   * Calcule et assigne les classements aux participants
   * 
   * Règles de classement :
   * - Seuls les joueurs ayant trouvé le mot sont classés
   * - Classement par score décroissant
   * - En cas d'égalité, le premier arrivé est mieux classé
   * 
   * @param gameId - L'identifiant de la partie
   * @param participations - Les participations à classer
   */
  private async calculateRankings(
    gameId: string,
    participations: GameParticipation[]
  ): Promise<void> {
    // Séparer les gagnants (ont trouvé tous les mots) et les perdants (éliminés)
    const winners = participations.filter(p => p.found);
    const losers = participations.filter(p => !p.found);

    // --- CLASSEMENT DES GAGNANTS ---
    // Trier par temps croissant (le plus rapide gagne)
    winners.sort((a, b) => {
      const timeA = a.completionTimeSeconds ?? Infinity;
      const timeB = b.completionTimeSeconds ?? Infinity;
      return timeA - timeB;
    });

    // Assigner les rangs aux gagnants
    let currentRank = 1;
    for (let i = 0; i < winners.length; i++) {
      winners[i].rank = currentRank;
      await this.participationRepository.save(winners[i]);
      currentRank++;
    }

    // --- CLASSEMENT DES PERDANTS ---
    // Trier par nombre de mots trouvés décroissant
    losers.sort((a, b) => {
      return (b.wordsFound ?? 0) - (a.wordsFound ?? 0);
    });

    // Assigner les rangs aux perdants (après les gagnants)
    for (let i = 0; i < losers.length; i++) {
      // Vérifier l'égalité avec le joueur précédent
      if (i > 0 && losers[i].wordsFound === losers[i - 1].wordsFound) {
        // Même nombre de mots trouvés = même rang
        losers[i].rank = losers[i - 1].rank;
      } else {
        losers[i].rank = currentRank;
      }
      await this.participationRepository.save(losers[i]);

      // Incrémenter le rang seulement si le prochain joueur n'est pas à égalité
      if (i + 1 >= losers.length || losers[i].wordsFound !== losers[i + 1].wordsFound) {
        currentRank++;
      }
    }

    logger.info('Classements calculés', {
      gameId,
      winnersCount: winners.length,
      losersCount: losers.length,
      winnerRanks: winners.map(w => ({ userId: w.userId, rank: w.rank, time: w.completionTimeSeconds })),
      loserRanks: losers.map(l => ({ userId: l.userId, rank: l.rank, wordsFound: l.wordsFound })),
    });
  }

  /**
   * Calcule et met à jour les scores ELO des participants
   *
   * Utilise une variante multijoueur du système ELO où chaque joueur
   * est considéré comme jouant un match contre tous les autres joueurs.
   *
   * @param gameId - L'identifiant de la partie
   * @param participations - Les participations avec classements déjà calculés
   */
  private async calculateEloRatings(
    gameId: string,
    participations: GameParticipation[]
  ): Promise<void> {
    logger.info('Calcul des scores ELO', { gameId });

    // Récupérer les utilisateurs pour avoir leur ELO actuel
    const userIds = participations.map(p => p.userId);
    const users = await this.userRepository.find({
      where: { id: In(userIds) }
    });
    const userMap = new Map(users.map(u => [u.id, u]));

    // Facteur K (volatilité)
    const K = 32;

    // Pour chaque joueur, calculer le changement d'ELO
    for (const p1 of participations) {
      const user1 = userMap.get(p1.userId);
      if (!user1) continue;

      let totalExpectedScore = 0;
      let totalActualScore = 0;
      let opponentCount = 0;

      // Comparer avec tous les autres joueurs
      for (const p2 of participations) {
        if (p1.userId === p2.userId) continue;

        const user2 = userMap.get(p2.userId);
        if (!user2) continue;

        opponentCount++;

        // Calculer l'espérance de gain (Expected Score)
        // E = 1 / (1 + 10^((Rb - Ra) / 400))
        const expectedScore = 1 / (1 + Math.pow(10, (user2.eloRating - user1.eloRating) / 400));
        totalExpectedScore += expectedScore;

        // Calculer le score réel (Actual Score)
        // 1 si p1 bat p2, 0.5 si égalité, 0 si p1 perd contre p2
        let actualScore = 0;
        
        // Si p1 a un rang et p2 n'en a pas (p1 a fini, p2 a perdu) -> p1 gagne
        if (p1.rank !== null && p2.rank === null) {
          actualScore = 1;
        }
        // Si p1 n'a pas de rang et p2 en a un (p1 a perdu, p2 a fini) -> p1 perd
        else if (p1.rank === null && p2.rank !== null) {
          actualScore = 0;
        }
        // Si aucun n'a de rang (tous les deux ont perdu) -> égalité
        else if (p1.rank === null && p2.rank === null) {
          actualScore = 0.5;
        }
        // Si les deux ont un rang
        else if (p1.rank !== null && p2.rank !== null) {
          if (p1.rank < p2.rank) {
            actualScore = 1; // p1 mieux classé (rank plus petit)
          } else if (p1.rank > p2.rank) {
            actualScore = 0; // p1 moins bien classé
          } else {
            actualScore = 0.5; // égalité
          }
        }

        totalActualScore += actualScore;
      }

      if (opponentCount > 0) {
        // Calculer le changement d'ELO
        // Delta = K * (Actual - Expected)
        // On divise par le nombre d'adversaires pour normaliser ou on traite comme N matchs
        // Dans un tournoi multijoueur, on peut faire la somme des changements
        // Formule adaptée: K * (ScoreRéelTotal - ScoreAttenduTotal)
        // On divise K par (N-1) pour éviter des variations trop violentes dans les grandes parties ?
        // Ou on garde K standard. Pour 10 joueurs, ça ferait 9 matchs.
        // Si on bat tout le monde, on gagne beaucoup. C'est logique.
        
        // Ajustement du K en fonction du nombre de joueurs pour éviter l'inflation/déflation excessive
        // K_adjusted = K / (N-1) * 2 (pour garder une amplitude raisonnable)
        // Simplifions: on utilise la formule standard somme des matchs
        
        const eloChange = Math.round(K * (totalActualScore - totalExpectedScore));
        
        // Mettre à jour la participation
        p1.eloChange = eloChange;
        await this.participationRepository.save(p1);

        // Mettre à jour l'utilisateur
        user1.eloRating += eloChange;
        // Empêcher l'ELO de descendre en dessous de 0
        if (user1.eloRating < 0) user1.eloRating = 0;
        
        await this.userRepository.save(user1);

        logger.info('ELO mis à jour', {
          userId: user1.id,
          oldElo: user1.eloRating - eloChange,
          newElo: user1.eloRating,
          change: eloChange,
          rank: p1.rank
        });
      }
    }
  }

  // ==========================================
  // Récupération des Résultats
  // ==========================================

  /**
   * Récupère les résultats complets d'une partie
   * 
   * @param gameId - L'identifiant de la partie
   * @param includeWord - Inclure le mot dans les résultats (défaut: false)
   * @returns Les résultats avec classements
   * 
   * @example
   * ```typescript
   * const results = await gameService.getGameResults(gameId, true);
   * console.log('Mot:', results.word);
   * console.log('Classement:');
   * results.rankings.forEach(r => {
   *   console.log(`${r.rank}. ${r.user.username} - ${r.score} pts`);
   * });
   * ```
   */
  async getGameResults(gameId: string, includeWord: boolean = false): Promise<GameResults> {
    await this.ensureInitialized();

    logger.debug('Récupération des résultats de la partie', { gameId });

    // Récupérer la partie
    const game = await this.gameRepository.findOne({ 
      where: { id: gameId } 
    });

    // Récupérer les participations avec les utilisateurs
    const participations = await this.participationRepository.find({
      where: { gameId },
      relations: ['user'],
      order: { 
        score: 'DESC',
        completionTimeSeconds: 'ASC'
      }
    });

    // Construire les rankings
    const rankings: ParticipantResult[] = participations.map(p => ({
      rank: p.rank,
      user: {
        id: p.user.id,
        username: p.user.username,
        nickname: p.nickname,
        avatarUrl: p.user.avatarUrl,
        eloRating: p.user.eloRating,
      },
      score: p.score,
      eloChange: p.eloChange,
      attempts: p.attempts,
      completionTime: p.completionTimeSeconds,
      found: p.found,
      guesses: p.guesses,
    }));

    // Trier par rang (les non-classés à la fin)
    rankings.sort((a, b) => {
      if (a.rank === null && b.rank === null) return 0;
      if (a.rank === null) return 1;
      if (b.rank === null) return -1;
      return a.rank - b.rank;
    });

    const results: GameResults = {
      game,
      rankings,
    };

    // Inclure le mot seulement si demandé et si la partie est terminée
    if (includeWord && game?.status === GameStatus.FINISHED) {
      results.word = game.word;
      results.words = game.words || [game.word];
    }

    return results;
  }

  /**
   * Récupère l'état actuel d'une participation
   * 
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant du joueur
   * @returns La participation ou null si non trouvée
   */
  async getParticipation(gameId: string, userId: string): Promise<GameParticipation | null> {
    await this.ensureInitialized();

    return this.participationRepository.findOne({
      where: { gameId, userId },
      relations: ['game']
    });
  }

  /**
   * Récupère l'historique des tentatives d'un joueur pour une partie
   * 
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant du joueur
   * @returns Les tentatives avec leurs résultats
   */
  async getPlayerGuessHistory(
    gameId: string, 
    userId: string
  ): Promise<{ guess: string; result: LetterStatus[] }[]> {
    await this.ensureInitialized();

    const game = await this.gameRepository.findOne({ where: { id: gameId } });
    const participation = await this.participationRepository.findOne({
      where: { gameId, userId }
    });

    if (!game || !participation) {
      return [];
    }

    // Recalculer les résultats pour chaque tentative
    return participation.guesses.map(guess => ({
      guess,
      result: wordService.compareGuess(guess, game.word).statuses
    }));
  }

  // ==========================================
  // Gestion des Rooms Privées
  // ==========================================

  /**
   * Génère un code de room aléatoire unique
   * 
   * Le code utilise des caractères faciles à lire (sans I/1, O/0)
   * et est en majuscules pour éviter les confusions.
   * 
   * @returns Un code de room de 8 caractères
   */
  private generateRoomCode(): string {
    let code = '';
    const charset = ROOM_CODE_CONFIG.CHARSET;
    
    for (let i = 0; i < ROOM_CODE_CONFIG.LENGTH; i++) {
      const randomIndex = Math.floor(Math.random() * charset.length);
      code += charset[randomIndex];
    }
    
    logger.debug('Code de room généré', { code });
    return code;
  }

  /**
   * Récupère une partie par son code de room
   * 
   * @param roomCode - Le code de la room (insensible à la casse)
   * @returns La partie ou null si non trouvée
   * 
   * @example
   * ```typescript
   * const game = await gameService.getGameByRoomCode('ABCD1234');
   * if (game) {
   *   await gameService.joinGame(game.id, userId);
   * }
   * ```
   */
  async getGameByRoomCode(roomCode: string): Promise<Game | null> {
    await this.ensureInitialized();

    const normalizedCode = roomCode.toUpperCase().trim();
    
    logger.debug('Recherche de partie par code', { roomCode: normalizedCode });

    const game = await this.gameRepository.findOne({
      where: { roomCode: normalizedCode }
    });

    if (game) {
      logger.debug('Partie trouvée', { gameId: game.id, status: game.status });
    } else {
      logger.debug('Aucune partie trouvée avec ce code');
    }

    return game;
  }

  // ==========================================
  // Liste des Parties
  // ==========================================

  /**
   * Récupère la liste des parties en attente de joueurs
   * 
   * Retourne uniquement les parties publiques en statut 'waiting'
   * 
   * @param limit - Nombre maximum de parties à retourner (défaut: 20)
   * @returns Liste des parties disponibles
   * 
   * @example
   * ```typescript
   * const games = await gameService.getActiveGames(10);
   * games.forEach(g => {
   *   console.log(`${g.id} - ${g.gameMode} - ${g.maxPlayers} joueurs max`);
   * });
   * ```
   */
  async getActiveGames(limit: number = 20): Promise<Game[]> {
    await this.ensureInitialized();

    logger.debug('Récupération des parties actives', { limit });

    const games = await this.gameRepository.find({
      where: { 
        status: GameStatus.WAITING, 
        isPrivate: false 
      },
      order: { createdAt: 'DESC' },
      take: Math.min(limit, 50), // Limite maximum de 50
    });

    logger.debug('Parties actives trouvées', { count: games.length });

    return games;
  }

  /**
   * Récupère une partie par son ID
   * 
   * @param gameId - L'identifiant de la partie
   * @returns La partie ou null si non trouvée
   */
  async getGameById(gameId: string): Promise<Game | null> {
    await this.ensureInitialized();

    return this.gameRepository.findOne({ 
      where: { id: gameId } 
    });
  }

  /**
   * Récupère une partie avec ses participants
   * 
   * @param gameId - L'identifiant de la partie
   * @returns La partie avec ses relations ou null
   */
  async getGameWithParticipants(gameId: string): Promise<Game | null> {
    await this.ensureInitialized();

    return this.gameRepository.findOne({
      where: { id: gameId },
      relations: ['participations', 'participations.user']
    });
  }

  /**
   * Compte le nombre de participants dans une partie
   * 
   * @param gameId - L'identifiant de la partie
   * @returns Le nombre de participants
   */
  async getPlayersCount(gameId: string): Promise<number> {
    await this.ensureInitialized();

    return this.participationRepository.count({ 
      where: { gameId } 
    });
  }

  // ==========================================
  // Gestion du Cache
  // ==========================================

  /**
   * Met en cache l'état d'une partie
   * 
   * @param game - La partie à cacher
   */
  private async cacheGameState(game: Game): Promise<void> {
    try {
      const playersCount = await this.getPlayersCount(game.id);
      
      const gameState: GameState = {
        gameId: game.id,
        status: game.status,
        playersCount,
        startedAt: game.startedAt,
        wordLength: game.word.length,
      };

      await cacheService.setActiveGame(game.id, gameState);
      
      logger.debug('État de la partie mis en cache', { gameId: game.id });
    } catch (error) {
      logger.error('Erreur lors de la mise en cache de la partie', { 
        gameId: game.id, 
        error 
      });
      // Ne pas bloquer si le cache échoue
    }
  }

  /**
   * Met à jour le compteur de joueurs dans le cache
   * 
   * @param gameId - L'identifiant de la partie
   */
  private async updateCachedPlayersCount(gameId: string): Promise<void> {
    try {
      const playersCount = await this.getPlayersCount(gameId);
      await cacheService.updateActiveGameField(gameId, 'playersCount', playersCount);
    } catch (error) {
      logger.error('Erreur lors de la mise à jour du cache des joueurs', { 
        gameId, 
        error 
      });
    }
  }

  // ==========================================
  // Méthodes Utilitaires
  // ==========================================

  /**
   * Quitte une partie (supprime la participation)
   * 
   * Seulement possible si la partie n'a pas encore commencé.
   * 
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant du joueur
   * @returns true si le joueur a quitté, false sinon
   */
  async leaveGame(gameId: string, userId: string): Promise<boolean> {
    await this.ensureInitialized();

    const game = await this.gameRepository.findOne({ where: { id: gameId } });
    
    if (!game || game.status !== GameStatus.WAITING) {
      logger.warn('Impossible de quitter la partie', { gameId, userId });
      return false;
    }

    const result = await this.participationRepository.delete({ gameId, userId });
    
    if (result.affected && result.affected > 0) {
      logger.info('Joueur a quitté la partie', { gameId, userId });
      await this.updateCachedPlayersCount(gameId);
      return true;
    }

    return false;
  }

  /**
   * Annule une partie (la supprime complètement)
   * 
   * Seulement possible si la partie n'a pas encore commencé.
   * 
   * @param gameId - L'identifiant de la partie
   * @returns true si la partie a été annulée, false sinon
   */
  async cancelGame(gameId: string): Promise<boolean> {
    await this.ensureInitialized();

    const game = await this.gameRepository.findOne({ where: { id: gameId } });
    
    if (!game || game.status !== GameStatus.WAITING) {
      logger.warn('Impossible d\'annuler la partie', { gameId });
      return false;
    }

    // Supprimer les participations d'abord (cascade devrait le faire, mais par sécurité)
    await this.participationRepository.delete({ gameId });
    
    // Supprimer la partie
    await this.gameRepository.delete({ id: gameId });
    
    // Nettoyer le cache
    await cacheService.deleteActiveGame(gameId);

    logger.info('Partie annulée', { gameId });
    
    return true;
  }

  /**
   * Force la fin d'une partie (timeout ou abandon)
   * 
   * @param gameId - L'identifiant de la partie
   * @param reason - Raison de la fin forcée
   */
  async forceEndGame(gameId: string, reason: string = 'timeout'): Promise<void> {
    await this.ensureInitialized();

    logger.info('Fin forcée de la partie', { gameId, reason });

    const game = await this.gameRepository.findOne({ where: { id: gameId } });
    
    if (!game || game.status === GameStatus.FINISHED) {
      return;
    }

    // Récupérer les participations pour calculer les rangs
    const participations = await this.participationRepository.find({
      where: { gameId }
    });

    // Calculer les classements pour ceux qui ont trouvé
    await this.calculateRankings(gameId, participations);

    // Marquer la partie comme terminée
    await this.gameRepository.update(gameId, {
      status: GameStatus.FINISHED,
      endedAt: new Date(),
    });

    // Nettoyer le cache
    await cacheService.deleteActiveGame(gameId);

    logger.info('Partie terminée de force', { gameId, reason });
  }

  /**
   * Récupère les statistiques globales des parties
   * 
   * @returns Statistiques globales
   */
  async getGlobalStats(): Promise<{
    totalGames: number;
    activeGames: number;
    waitingGames: number;
    finishedGames: number;
    totalParticipations: number;
  }> {
    await this.ensureInitialized();

    const [
      totalGames,
      activeGames,
      waitingGames,
      finishedGames,
      totalParticipations
    ] = await Promise.all([
      this.gameRepository.count(),
      this.gameRepository.count({ where: { status: GameStatus.ACTIVE } }),
      this.gameRepository.count({ where: { status: GameStatus.WAITING } }),
      this.gameRepository.count({ where: { status: GameStatus.FINISHED } }),
      this.participationRepository.count(),
    ]);

    return {
      totalGames,
      activeGames,
      waitingGames,
      finishedGames,
      totalParticipations,
    };
  }

  /**
   * Récupère l'historique des parties d'un joueur
   * 
   * @param userId - L'identifiant du joueur
   * @param limit - Nombre maximum de parties (défaut: 10)
   * @returns Les participations récentes du joueur
   */
  async getPlayerHistory(userId: string, limit: number = 10): Promise<GameParticipation[]> {
    await this.ensureInitialized();

    return this.participationRepository.find({
      where: { userId },
      relations: ['game'],
      order: { joinedAt: 'DESC' },
      take: Math.min(limit, 50),
    });
  }

  /**
   * Récupère les statistiques d'un joueur
   * 
   * @param userId - L'identifiant du joueur
   * @returns Statistiques du joueur
   */
  async getPlayerStats(userId: string): Promise<{
    totalGames: number;
    gamesWon: number;
    totalScore: number;
    averageAttempts: number;
    winRate: number;
    bestScore: number;
  }> {
    await this.ensureInitialized();

    const participations = await this.participationRepository.find({
      where: { userId }
    });

    const totalGames = participations.length;
    const gamesWon = participations.filter(p => p.found).length;
    const totalScore = participations.reduce((sum, p) => sum + p.score, 0);
    const totalAttempts = participations.reduce((sum, p) => sum + p.attempts, 0);
    const bestScore = participations.length > 0 
      ? Math.max(...participations.map(p => p.score))
      : 0;

    return {
      totalGames,
      gamesWon,
      totalScore,
      averageAttempts: totalGames > 0 ? totalAttempts / totalGames : 0,
      winRate: totalGames > 0 ? (gamesWon / totalGames) * 100 : 0,
      bestScore,
    };
  }

  /**
   * Récupère toutes les participations d'une partie
   *
   * @param gameId - L'identifiant de la partie
   * @returns La liste des participations
   */
  async getGameParticipations(gameId: string): Promise<GameParticipation[]> {
    return await this.participationRepository.find({
      where: { gameId },
      relations: ['user'],
    });
  }

  /**
   * Met à jour le nickname d'un joueur dans sa participation à une partie
   *
   * @param gameId - L'identifiant de la partie
   * @param userId - L'identifiant de l'utilisateur
   * @param nickname - Le nouveau nickname
   * @returns La participation mise à jour
   */
  async updateParticipationNickname(
    gameId: string,
    userId: string,
    nickname: string
  ): Promise<GameParticipation> {
    const participation = await this.participationRepository.findOne({
      where: { gameId, userId },
    });

    if (!participation) {
      throw new Error('Participation non trouvée');
    }

    participation.nickname = nickname;
    await this.participationRepository.save(participation);

    logger.info('Nickname de participation mis à jour', {
      gameId,
      userId,
      nickname,
    });

    return participation;
  }

  /**
   * Met à jour le gameNickname par défaut d'un utilisateur
   *
   * @param userId - L'identifiant de l'utilisateur
   * @param gameNickname - Le nouveau nickname par défaut
   */
  async updateUserGameNickname(
    userId: string,
    gameNickname: string
  ): Promise<void> {
    await this.userRepository.update(
      { id: userId },
      { gameNickname }
    );

    logger.info('Game nickname utilisateur mis à jour', {
      userId,
      gameNickname,
    });
  }
}

// ==========================================
// Export
// ==========================================

/** Instance singleton du service de jeu */
export const gameService = new GameService();

/** Export par défaut pour compatibilité */
export default gameService;