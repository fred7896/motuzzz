import { Router } from 'express';
import gameController from '../controllers/game.controller';
import { authenticate } from '../middleware/auth.middleware';

const router = Router();

/**
 * Routes pour la gestion des parties
 */

// Créer une nouvelle partie (authentification requise)
router.post('/', authenticate, gameController.createGame);

// Lister les parties actives (publiques)
router.get('/', gameController.getActiveGames);

// Statistiques globales
router.get('/stats', gameController.getGlobalStats);

// Récupérer une partie par son code de room
router.get('/room/:roomCode', gameController.getGameByRoomCode);

// Récupérer une partie par son ID
router.get('/:gameId', gameController.getGame);

// Rejoindre une partie
router.post('/:gameId/join', authenticate, gameController.joinGame);

// Quitter une partie
router.post('/:gameId/leave', authenticate, gameController.leaveGame);

// Récupérer les résultats d'une partie
router.get('/:gameId/results', gameController.getGameResults);

export default router;
