import { Request, Response } from 'express';
import gameService, { CreateGameOptions } from '../services/game.service';
import { GameStatus } from '../entities/Game.entity';
import { logger } from '../utils/logger';

/**
 * Contrôleur pour la gestion des parties de jeu
 */
class GameController {
  /**
   * Crée une nouvelle partie multijoueur
   */
  async createGame(req: Request, res: Response): Promise<void> {
    try {
      const { mode, isPrivate, maxPlayers, wordLength, wordCount, randomLength, maxAttempts } = req.body;
      const userId = (req as any).user?.id;

      // Validation des paramètres
      if (!mode || !['daily', 'quick', 'tournament'].includes(mode)) {
        res.status(400).json({
          success: false,
          message: 'Mode de jeu invalide. Utilisez: daily, quick, ou tournament',
        });
        return;
      }

      const options: CreateGameOptions = {
        mode,
        isPrivate: isPrivate ?? false,
        maxPlayers: maxPlayers ? parseInt(maxPlayers) : undefined,
        wordLength: wordLength ? parseInt(wordLength) : undefined,
        wordCount: wordCount ? parseInt(wordCount) : undefined,
        randomLength: randomLength ?? false,
        maxAttempts: maxAttempts ? parseInt(maxAttempts) : undefined,
        creatorId: userId,
      };

      logger.info('Création d\'une nouvelle partie - body reçu', {
        body: req.body,
        parsedOptions: options
      });

      const game = await gameService.createGame(options);

      res.status(201).json({
        success: true,
        data: {
          id: game.id,
          gameMode: game.gameMode,
          isPrivate: game.isPrivate,
          roomCode: game.roomCode,
          maxPlayers: game.maxPlayers,
          status: game.status,
          startedAt: game.startedAt,
          endedAt: game.endedAt,
          createdAt: game.createdAt,
          hostId: game.createdBy || undefined,
          wordLength: game.word.length,  // First word length
          wordCount: game.wordCount,  // Number of words
          maxAttempts: game.maxAttempts,  // Number of attempts per word
        },
        message: 'Partie créée avec succès',
      });
    } catch (error) {
      logger.error('Erreur lors de la création de la partie', { error });
      res.status(500).json({
        success: false,
        message: error instanceof Error ? error.message : 'Erreur lors de la création de la partie',
      });
    }
  }

  /**
   * Récupère une partie par son ID
   */
  async getGame(req: Request, res: Response): Promise<void> {
    try {
      const { gameId } = req.params;

      const game = await gameService.getGameById(gameId);

      if (!game) {
        res.status(404).json({
          success: false,
          message: 'Partie non trouvée',
        });
        return;
      }

      logger.info('getGame - données de la partie', {
        gameId,
        wordCount: game.wordCount,
        maxAttempts: game.maxAttempts,
        wordLength: game.word.length,
      });

      res.json({
        success: true,
        data: {
          id: game.id,
          gameMode: game.gameMode,
          isPrivate: game.isPrivate,
          roomCode: game.roomCode,
          maxPlayers: game.maxPlayers,
          status: game.status,
          startedAt: game.startedAt,
          endedAt: game.endedAt,
          createdAt: game.createdAt,
          hostId: game.createdBy || undefined,
          wordLength: game.word.length,  // Send word length but not the word itself
          wordCount: game.wordCount,  // Number of words
          maxAttempts: game.maxAttempts,  // Number of attempts per word
          firstLetter: game.status === GameStatus.ACTIVE ? game.word[0] : undefined,  // Send first letter only if game started
        },
      });
    } catch (error) {
      logger.error('Erreur lors de la récupération de la partie', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération de la partie',
      });
    }
  }

  /**
   * Récupère une partie par son code de room
   */
  async getGameByRoomCode(req: Request, res: Response): Promise<void> {
    try {
      const { roomCode } = req.params;

      const game = await gameService.getGameByRoomCode(roomCode);

      if (!game) {
        res.status(404).json({
          success: false,
          message: 'Partie non trouvée avec ce code',
        });
        return;
      }

      res.json({
        success: true,
        data: game,
      });
    } catch (error) {
      logger.error('Erreur lors de la récupération de la partie par code', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération de la partie',
      });
    }
  }

  /**
   * Liste les parties actives (en attente de joueurs)
   */
  async getActiveGames(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;

      const games = await gameService.getActiveGames(limit);

      res.json({
        success: true,
        data: games,
        count: games.length,
      });
    } catch (error) {
      logger.error('Erreur lors de la récupération des parties actives', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération des parties',
      });
    }
  }

  /**
   * Rejoindre une partie
   */
  async joinGame(req: Request, res: Response): Promise<void> {
    try {
      const { gameId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentification requise',
        });
        return;
      }

      const participation = await gameService.joinGame(gameId, userId);

      res.json({
        success: true,
        data: participation,
        message: 'Vous avez rejoint la partie',
      });
    } catch (error) {
      logger.error('Erreur lors de la tentative de rejoindre une partie', { error });
      res.status(400).json({
        success: false,
        message: error instanceof Error ? error.message : 'Erreur lors de la tentative de rejoindre la partie',
      });
    }
  }

  /**
   * Quitter une partie
   */
  async leaveGame(req: Request, res: Response): Promise<void> {
    try {
      const { gameId } = req.params;
      const userId = (req as any).user?.id;

      if (!userId) {
        res.status(401).json({
          success: false,
          message: 'Authentification requise',
        });
        return;
      }

      const success = await gameService.leaveGame(gameId, userId);

      if (success) {
        res.json({
          success: true,
          message: 'Vous avez quitté la partie',
        });
      } else {
        res.status(400).json({
          success: false,
          message: 'Impossible de quitter la partie',
        });
      }
    } catch (error) {
      logger.error('Erreur lors de la tentative de quitter une partie', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la tentative de quitter la partie',
      });
    }
  }

  /**
   * Récupère les résultats d'une partie
   */
  async getGameResults(req: Request, res: Response): Promise<void> {
    try {
      const { gameId } = req.params;
      const includeWord = req.query.includeWord === 'true';

      const results = await gameService.getGameResults(gameId, includeWord);

      res.json({
        success: true,
        data: results,
      });
    } catch (error) {
      logger.error('Erreur lors de la récupération des résultats', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération des résultats',
      });
    }
  }

  /**
   * Récupère les statistiques globales
   */
  async getGlobalStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await gameService.getGlobalStats();

      res.json({
        success: true,
        data: stats,
      });
    } catch (error) {
      logger.error('Erreur lors de la récupération des statistiques', { error });
      res.status(500).json({
        success: false,
        message: 'Erreur lors de la récupération des statistiques',
      });
    }
  }
}

export default new GameController();
