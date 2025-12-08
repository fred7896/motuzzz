/**
 * Routes pour les achievements
 * 
 * @author Wordle Multiplayer Team
 */

import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import {
  getUserAchievements,
  getAchievementsSummary,
  getUserPoints,
  checkAchievements,
  getPublicUserAchievements
} from '../controllers/achievement.controller';

const router = Router();

// Toutes les routes nécessitent une authentification
router.use(authenticate);

/**
 * GET /api/achievements
 * Récupère tous les achievements avec le statut pour l'utilisateur connecté
 */
router.get('/', getUserAchievements);

/**
 * GET /api/achievements/summary
 * Récupère le résumé des achievements (total, débloqués, points, récents)
 */
router.get('/summary', getAchievementsSummary);

/**
 * GET /api/achievements/points
 * Récupère le total des points d'achievements
 */
router.get('/points', getUserPoints);

/**
 * POST /api/achievements/check
 * Force une vérification des achievements
 */
router.post('/check', checkAchievements);

/**
 * GET /api/achievements/user/:userId
 * Récupère les achievements publics d'un utilisateur spécifique
 */
router.get('/user/:userId', getPublicUserAchievements);

export default router;