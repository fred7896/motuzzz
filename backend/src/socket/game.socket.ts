/**
 * Game Socket Handler
 * 
 * Gestionnaire des événements WebSocket liés aux parties de jeu.
 * Gère la connexion aux rooms de jeu, les tentatives, et la synchronisation
 * en temps réel entre les joueurs.
 * 
 * @module socket/game.socket
 */

import { Server as SocketIOServer, Socket } from 'socket.io';
import { User } from '../entities/User.entity';
import { GameStatus } from '../entities/Game.entity';
import gameService from '../services/game.service';
import achievementService from '../services/achievement.service';
import cacheService from '../services/cache.service';
import { logger } from '../utils/logger';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Socket authentifié avec les informations utilisateur
 */
interface AuthSocket extends Socket {
  /** L'utilisateur authentifié */
  user: User;
}

/**
 * Données pour rejoindre une partie
 */
interface JoinGameData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour quitter une partie
 */
interface LeaveGameData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour signaler qu'un joueur est prêt
 */
interface PlayerReadyData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour démarrer une partie
 */
interface StartGameData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour soumettre une tentative
 */
interface SubmitGuessData {
  /** Identifiant de la partie */
  gameId: string;
  /** Mot proposé */
  guess: string;
}

/**
 * Données pour obtenir les joueurs d'une partie
 */
interface GetGamePlayersData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour mettre à jour le nickname
 */
interface UpdateNicknameData {
  /** Identifiant de la partie */
  gameId: string;
  /** Nouveau nickname */
  nickname: string;
}

/**
 * Réponse standard des callbacks
 */
interface SocketResponse<T = any> {
  /** Indique si l'opération a réussi */
  success: boolean;
  /** Données de retour en cas de succès */
  data?: T;
  /** Message d'erreur en cas d'échec */
  error?: string;
}

// ==========================================
// Constantes
// ==========================================

/**
 * Préfixe utilisé pour les rooms de jeu
 * Format: game:{gameId}
 */
const GAME_ROOM_PREFIX = 'game:';

/**
 * Délai du compte à rebours avant le démarrage (en ms)
 */
const COUNTDOWN_DELAY = 4000;

/**
 * Compte à rebours initial (en secondes)
 */
const COUNTDOWN_SECONDS = 4;

// ==========================================
// Game Socket Handler
// ==========================================

/**
 * Configure les gestionnaires d'événements de jeu pour un socket
 * 
 * Événements gérés :
 * - `join_game` : Rejoindre une partie
 * - `leave_game` : Quitter une partie
 * - `player_ready` : Signaler qu'on est prêt
 * - `start_game` : Démarrer la partie (host)
 * - `submit_guess` : Soumettre une tentative
 * - `get_game_players` : Obtenir la liste des joueurs
 * 
 * @param io - L'instance Socket.io
 * @param socket - Le socket authentifié de l'utilisateur
 * 
 * @example
 * ```typescript
 * // Côté client
 * socket.emit('join_game', { gameId: '123' }, (response) => {
 *   if (response.success) {
 *     console.log('Rejoint la partie');
 *   }
 * });
 * 
 * socket.on('player_joined', (data) => {
 *   console.log(`${data.user.username} a rejoint`);
 * });
 * ```
 */
export default function gameSocketHandler(
  io: SocketIOServer,
  socket: AuthSocket
): void {
  const user = socket.user;

  // Helper pour construire le nom de la room
  const getRoom = (gameId: string): string => `${GAME_ROOM_PREFIX}${gameId}`;

  // ==========================================
  // Rejoindre une partie
  // ==========================================

  /**
   * Événement: join_game
   * 
   * Permet à un joueur de rejoindre une partie.
   * - Vérifie les conditions d'accès
   * - Ajoute le joueur à la room Socket.io
   * - Notifie les autres joueurs
   * 
   * @emits player_joined - Aux autres joueurs de la partie
   */
  socket.on('join_game', async (
    data: JoinGameData,
    callback?: (response: SocketResponse) => void
  ) => {
    const { gameId } = data;

    logger.debug('Demande de rejoindre une partie', {
      gameId,
      userId: user.id,
      username: user.username,
    });

    try {
      // Rejoindre la partie via le service
      const participation = await gameService.joinGame(gameId, user.id);

      // Récupérer les informations de la partie
      const game = await gameService.getGameById(gameId);

      // Rejoindre la room Socket.io
      socket.join(getRoom(gameId));

      logger.info('Joueur a rejoint la partie via WebSocket', {
        gameId,
        userId: user.id,
        username: user.username,
      });

      // Notifier TOUS les joueurs de la room (y compris celui qui rejoint)
      // Cela permet à tous les joueurs de mettre à jour leur liste en temps réel
      io.to(getRoom(gameId)).emit('player_joined', {
        user: {
          id: user.id,
          username: user.username,
          avatarUrl: user.avatarUrl,
        },
      });

      // Si la partie est déjà active, émettre game_started au joueur qui rejoint
      // pour qu'il puisse démarrer immédiatement (utile en cas de reconnexion)
      if (game && game.status === GameStatus.ACTIVE && game.startedAt) {
        const lateJoinData = {
          startTime: game.startedAt.toISOString(),
          wordLength: game.word.length,
          maxAttempts: game.maxAttempts,
          firstLetter: game.word[0],
        };

        logger.info('Partie déjà active, envoi de game_started au joueur', {
          gameId,
          userId: user.id,
          word: game.word,
          data: lateJoinData
        });

        socket.emit('game_started', lateJoinData);
      }

      // Callback de succès (si fourni)
      if (callback && typeof callback === 'function') {
        callback({
          success: true,
          data: {
            participation: {
              id: participation.id,
              gameId: participation.gameId,
              userId: participation.userId,
              attempts: participation.attempts,
              found: participation.found,
              joinedAt: participation.joinedAt,
            },
          },
        });
      }
    } catch (error: any) {
      logger.error('Erreur lors de la connexion à la partie', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      // Callback d'erreur (si fourni)
      if (callback && typeof callback === 'function') {
        callback({
          success: false,
          error: error.message || 'Impossible de rejoindre la partie',
        });
      }
    }
  });

  // ==========================================
  // Quitter une partie
  // ==========================================

  /**
   * Événement: leave_game
   * 
   * Permet à un joueur de quitter une partie.
   * - Retire le joueur de la room Socket.io
   * - Notifie les autres joueurs
   * 
   * @emits player_left - Aux autres joueurs de la partie
   */
  socket.on('leave_game', (data: LeaveGameData) => {
    const { gameId } = data;

    logger.debug('Joueur quitte la partie', {
      gameId,
      userId: user.id,
      username: user.username,
    });

    // Quitter la room Socket.io
    socket.leave(getRoom(gameId));

    // Notifier les autres joueurs
    socket.to(getRoom(gameId)).emit('player_left', {
      userId: user.id,
      username: user.username,
    });

    logger.info('Joueur a quitté la partie via WebSocket', {
      gameId,
      userId: user.id,
      username: user.username,
    });
  });

  // ==========================================
  // Signaler que le joueur est prêt
  // ==========================================

  /**
   * Événement: player_ready
   * 
   * Signale que le joueur est prêt à commencer.
   * - Notifie les autres joueurs
   * - Utilisé pour la synchronisation avant le démarrage
   * 
   * @emits player_ready_update - Aux autres joueurs de la partie
   */
  socket.on('player_ready', async (
    data: PlayerReadyData,
    callback: (response: SocketResponse) => void
  ) => {
    const { gameId } = data;

    logger.debug('Joueur prêt', {
      gameId,
      userId: user.id,
      username: user.username,
    });

    try {
      // Stocker l'état "prêt" dans le cache Redis
      await cacheService.set(
        `game:${gameId}:ready:${user.id}`,
        true,
        300 // TTL de 5 minutes
      );

      // Notifier les autres joueurs
      socket.to(getRoom(gameId)).emit('player_ready_update', {
        userId: user.id,
        username: user.username,
      });

      callback({ success: true });
    } catch (error: any) {
      logger.error('Erreur lors du signalement prêt', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      callback({
        success: false,
        error: error.message || 'Erreur lors du signalement',
      });
    }
  });

  // ==========================================
  // Démarrer la partie
  // ==========================================

  /**
   * Événement: start_game
   * 
   * Démarre une partie (réservé au créateur/host).
   * - Lance un compte à rebours
   * - Notifie tous les joueurs
   * - Change le statut de la partie
   * 
   * @emits game_starting - À tous les joueurs (avec countdown)
   * @emits game_started - À tous les joueurs (après countdown)
   */
  socket.on('start_game', async (
    data: StartGameData,
    callback: (response: SocketResponse) => void
  ) => {
    const { gameId } = data;

    logger.info('Demande de démarrage de partie', {
      gameId,
      userId: user.id,
      username: user.username,
    });

    try {
      // Démarrer la partie via le service
      const game = await gameService.startGame(gameId);

      // Émettre le compte à rebours à tous les joueurs de la room
      const gameStartingData = {
        countdown: COUNTDOWN_SECONDS,
        wordLength: game.word.length,
        maxAttempts: game.maxAttempts,
        firstLetter: game.word[0],
      };

      logger.info('Émission de game_starting', {
        gameId,
        word: game.word,
        data: gameStartingData
      });

      io.to(getRoom(gameId)).emit('game_starting', gameStartingData);

      logger.info('Compte à rebours lancé', { gameId });

      // Après le délai, notifier que la partie a commencé
      setTimeout(() => {
        try {
          const gameStartedData = {
            startTime: game.startedAt!.toISOString(),
            wordLength: game.word.length,
            maxAttempts: game.maxAttempts,
            firstLetter: game.word[0],
          };

          logger.info('Émission de game_started', {
            gameId,
            word: game.word,
            data: gameStartedData
          });

          io.to(getRoom(gameId)).emit('game_started', gameStartedData);

          logger.info('Partie démarrée', {
            gameId,
            startTime: game.startedAt,
          });
        } catch (error) {
          logger.error('Erreur lors de l\'émission de game_started', {
            gameId,
            error: error instanceof Error ? error.message : 'Erreur inconnue',
          });
        }
      }, COUNTDOWN_DELAY);

      callback({ success: true });
    } catch (error: any) {
      logger.error('Erreur lors du démarrage de la partie', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      callback({
        success: false,
        error: error.message || 'Impossible de démarrer la partie',
      });
    }
  });

  // ==========================================
  // Soumettre une tentative
  // ==========================================

  /**
   * Événement: submit_guess
   * 
   * Soumet une tentative de devinette.
   * - Valide le mot
   * - Calcule le résultat lettre par lettre
   * - Notifie les autres joueurs de la progression
   * - Vérifie si la partie est terminée
   * 
   * @emits player_progress - Aux autres joueurs (sans révéler les lettres)
   * @emits game_finished - À tous si la partie est terminée
   */
  socket.on('submit_guess', async (
    data: SubmitGuessData,
    callback: (response: SocketResponse) => void
  ) => {
    const { gameId, guess } = data;

    logger.debug('Soumission d\'une tentative', {
      gameId,
      userId: user.id,
      guess: guess.toUpperCase(),
    });

    try {
      // Soumettre la tentative via le service
      const result = await gameService.submitGuess(gameId, user.id, guess);

      if (result.valid) {
        // Callback avec le résultat
        callback({
          success: true,
          data: {
            result: result.result,
            found: result.found,
            attemptsRemaining: result.attemptsRemaining,
            score: result.score,
            // Multi-word fields
            movedToNextWord: result.movedToNextWord,
            currentWordIndex: result.currentWordIndex,
            wordsFound: result.wordsFound,
            totalWords: result.totalWords,
            nextWordLength: result.nextWordLength,
            nextWordFirstLetter: result.nextWordFirstLetter,
          },
        });

        // Récupérer la participation pour le nombre de tentatives
        const participation = await gameService.getParticipation(gameId, user.id);

        // Notifier les autres joueurs de la progression (AVEC les résultats mais SANS les lettres)
        socket.to(getRoom(gameId)).emit('player_progress', {
          userId: user.id,
          username: user.username,
          attempts: participation?.attempts ?? 0,
          found: result.found ?? false,
          currentWordIndex: participation?.currentWordIndex ?? 0,
          lastGuessResult: result.result, // Inclure les couleurs (correct/present/absent)
        });

        logger.info('Tentative soumise', {
          gameId,
          userId: user.id,
          found: result.found,
          attempts: participation?.attempts,
        });

        // Vérifier si le joueur a été éliminé
        if (result.attemptsRemaining === 0 && !result.found && !result.movedToNextWord) {
          // Notifier le joueur qu'il est éliminé
          socket.emit('player_eliminated', {
            message: 'Vous avez été éliminé. Vous pouvez observer les autres joueurs.',
          });

          // Notifier les autres joueurs
          socket.to(getRoom(gameId)).emit('player_status_changed', {
            userId: user.id,
            username: user.username,
            status: 'eliminated',
          });
        }

        // Si le mot a été trouvé ou si un joueur est éliminé, vérifier si la partie est terminée
        if (result.found || result.attemptsRemaining === 0) {
          await checkAndEmitGameFinished(io, gameId);
        }
      } else {
        // Tentative invalide
        callback({
          success: false,
          error: result.message || 'Tentative invalide',
        });
      }
    } catch (error: any) {
      logger.error('Erreur lors de la soumission de la tentative', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      callback({
        success: false,
        error: error.message || 'Erreur lors de la soumission',
      });
    }
  });

  // ==========================================
  // Obtenir les joueurs d'une partie
  // ==========================================

  /**
   * Événement: get_game_players
   * 
   * Récupère la liste des joueurs connectés dans une partie.
   * Utilise la room Socket.io pour obtenir les sockets actives.
   */
  socket.on('get_game_players', async (
    data: GetGamePlayersData,
    callback: (response: SocketResponse) => void
  ) => {
    const { gameId } = data;

    try {
      // Récupérer les sockets dans la room
      const sockets = await io.in(getRoom(gameId)).fetchSockets();

      // Créer un Set des userId en ligne
      const onlineUserIds = new Set<string>();
      sockets.forEach((s: any) => {
        const socketUser = s.user as User | undefined;
        if (socketUser) {
          onlineUserIds.add(socketUser.id);
        }
      });

      // Récupérer TOUTES les participations (base de données)
      const participations = await gameService.getGameParticipations(gameId);

      // Construire la liste des joueurs à partir des participations
      const players = participations.map((participation: any) => ({
        id: participation.userId,
        username: participation.user?.username || 'Joueur',
        avatarUrl: participation.user?.avatarUrl || null,
        nickname: participation.nickname || participation.user?.gameNickname || null,
        isOnline: onlineUserIds.has(participation.userId),
      }));

      callback({
        success: true,
        data: { players },
      });
    } catch (error: any) {
      logger.error('Erreur lors de la récupération des joueurs', {
        gameId,
        error: error.message,
      });

      callback({
        success: false,
        error: error.message || 'Erreur lors de la récupération',
      });
    }
  });

  // ==========================================
  // Gestion de la déconnexion
  // ==========================================

  /**
   * Événement: update_nickname
   *
   * Permet à un joueur de mettre à jour son nickname pour une partie.
   * Le nickname est sauvegardé dans GameParticipation et dans le profil utilisateur.
   *
   * @emits nickname_updated - Aux autres joueurs de la partie
   */
  socket.on('update_nickname', async (
    data: UpdateNicknameData,
    callback?: (response: SocketResponse) => void
  ) => {
    const { gameId, nickname } = data;

    logger.debug('Mise à jour du nickname', {
      gameId,
      userId: user.id,
      nickname,
    });

    try {
      // Validation du nickname
      if (!nickname || nickname.trim().length === 0) {
        if (callback && typeof callback === 'function') {
          callback({
            success: false,
            error: 'Le pseudo ne peut pas être vide',
          });
        }
        return;
      }

      if (nickname.length > 50) {
        if (callback && typeof callback === 'function') {
          callback({
            success: false,
            error: 'Le pseudo ne peut pas dépasser 50 caractères',
          });
        }
        return;
      }

      // Mettre à jour le nickname dans la participation
      await gameService.updateParticipationNickname(gameId, user.id, nickname);

      // Mettre à jour le gameNickname de l'utilisateur pour les futures parties
      await gameService.updateUserGameNickname(user.id, nickname);

      logger.info('Nickname mis à jour', {
        gameId,
        userId: user.id,
        nickname,
      });

      // Notifier tous les joueurs de la room
      io.to(getRoom(gameId)).emit('nickname_updated', {
        userId: user.id,
        nickname,
      });

      // Callback de succès
      if (callback && typeof callback === 'function') {
        callback({
          success: true,
          data: { nickname },
        });
      }
    } catch (error: any) {
      logger.error('Erreur lors de la mise à jour du nickname', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      if (callback && typeof callback === 'function') {
        callback({
          success: false,
          error: error.message || 'Erreur lors de la mise à jour du pseudo',
        });
      }
    }
  });

  /**
   * À la déconnexion, notifier les rooms que le joueur a quitté
   */
  socket.on('disconnect', () => {
    // Les rooms Socket.io gèrent automatiquement le nettoyage
    // Mais on peut ajouter une logique supplémentaire si nécessaire
    logger.debug('Socket déconnecté du handler de jeu', {
      userId: user.id,
      socketId: socket.id,
    });
  });
}

// ==========================================
// Fonctions Utilitaires
// ==========================================

/**
 * Vérifie si la partie est terminée et émet l'événement si c'est le cas
 * 
 * @param io - L'instance Socket.io
 * @param gameId - L'identifiant de la partie
 */
async function checkAndEmitGameFinished(
  io: SocketIOServer,
  gameId: string
): Promise<void> {
  try {
    // Récupérer les résultats de la partie
    const results = await gameService.getGameResults(gameId, true);

    // Vérifier si la partie est terminée
    if (results.game?.status === 'finished') {
      logger.info('Partie terminée, émission des résultats', { gameId });

      // Émettre les résultats à tous les joueurs
      io.to(`${GAME_ROOM_PREFIX}${gameId}`).emit('game_finished', {
        rankings: results.rankings.map((r) => ({
          rank: r.rank,
          userId: r.user.id,
          username: r.user.username,
          nickname: (r.user as any).nickname,
          avatarUrl: r.user.avatarUrl,
          score: r.score,
          attempts: r.attempts,
          completionTime: r.completionTime,
          found: r.found,
          eloRating: r.user.eloRating,
          eloChange: r.eloChange,
        })),
        word: results.word,
        words: results.words,
      });

      // Vérifier les achievements pour chaque joueur
      await checkAchievementsForGamePlayers(io, gameId, results);
    }
  } catch (error) {
    logger.error('Erreur lors de la vérification de fin de partie', {
      gameId,
      error,
    });
  }
}

/**
 * Vérifie et émet les achievements pour tous les joueurs d'une partie terminée
 *
 * @param io - L'instance Socket.io
 * @param gameId - L'identifiant de la partie
 * @param results - Les résultats de la partie
 */
async function checkAchievementsForGamePlayers(
  io: SocketIOServer,
  gameId: string,
  results: Awaited<ReturnType<typeof gameService.getGameResults>>
): Promise<void> {
  if (!results.game) return;

  logger.info('Vérification des achievements pour les joueurs', { gameId });

  for (const participant of results.rankings) {
    try {
      // Récupérer la participation complète
      const participation = await gameService.getParticipation(gameId, participant.user.id);
      
      if (!participation) continue;

      // Vérifier les achievements avec le contexte de la partie
      const achievementResult = await achievementService.checkAfterGameEnd(
        participant.user.id,
        participation,
        results.game
      );

      // Si des achievements ont été débloqués, notifier le joueur
      if (achievementResult.newlyUnlocked.length > 0) {
        logger.info('Achievements débloqués pour le joueur', {
          userId: participant.user.id,
          count: achievementResult.newlyUnlocked.length,
          achievements: achievementResult.newlyUnlocked.map(a => a.achievement.name),
        });

        // Émettre vers la room du joueur (il peut être dans plusieurs rooms)
        // On utilise la room du jeu pour atteindre le joueur
        const sockets = await io.in(`${GAME_ROOM_PREFIX}${gameId}`).fetchSockets();
        
        for (const socket of sockets) {
          const socketUser = (socket as any).user as User | undefined;
          if (socketUser?.id === participant.user.id) {
            socket.emit('achievements_unlocked', {
              achievements: achievementResult.newlyUnlocked.map(r => ({
                id: r.achievement.id,
                name: r.achievement.name,
                description: r.achievement.description,
                iconUrl: r.achievement.iconUrl,
                points: r.achievement.points,
                unlockedAt: r.unlockedAt,
              })),
              totalPoints: achievementResult.totalPoints,
            });
          }
        }
      }
    } catch (error) {
      logger.error('Erreur lors de la vérification des achievements pour un joueur', {
        userId: participant.user.id,
        gameId,
        error,
      });
    }
  }
}