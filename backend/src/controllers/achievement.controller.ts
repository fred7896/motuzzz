/**
 * Controller pour les achievements
 * 
 * Gère les endpoints REST pour :
 * - Récupérer les achievements d'un utilisateur
 * - Récupérer le résumé des achievements
 * - Forcer une vérification des achievements
 * 
 * @author Wordle Multiplayer Team
 */

import { Request, Response } from 'express';
import achievementService from '../services/achievement.service';
import { logger } from '../utils/logger';

/**
 * Récupère tous les achievements avec le statut pour l'utilisateur connecté
 * 
 * GET /api/achievements
 */
export const getUserAchievements = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      res.status(401).json({ 
        success: false, 
        message: 'Non authentifié' 
      });
      return;
    }

    const achievements = await achievementService.getUserAchievements(userId);

    res.json({
      success: true,
      data: achievements
    });
  } catch (error) {
    logger.error('Erreur lors de la récupération des achievements', { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des achievements'
    });
  }
};

/**
 * Récupère le résumé des achievements pour l'utilisateur connecté
 * 
 * GET /api/achievements/summary
 */
export const getAchievementsSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      res.status(401).json({ 
        success: false, 
        message: 'Non authentifié' 
      });
      return;
    }

    const summary = await achievementService.getAchievementsSummary(userId);

    res.json({
      success: true,
      data: summary
    });
  } catch (error) {
    logger.error('Erreur lors de la récupération du résumé des achievements', { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération du résumé'
    });
  }
};

/**
 * Récupère le total des points d'achievements pour l'utilisateur connecté
 * 
 * GET /api/achievements/points
 */
export const getUserPoints = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      res.status(401).json({ 
        success: false, 
        message: 'Non authentifié' 
      });
      return;
    }

    const points = await achievementService.getUserTotalPoints(userId);

    res.json({
      success: true,
      data: { points }
    });
  } catch (error) {
    logger.error('Erreur lors de la récupération des points', { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des points'
    });
  }
};

/**
 * Force une vérification des achievements pour l'utilisateur connecté
 * Utile pour synchroniser les achievements après des actions hors ligne
 * 
 * POST /api/achievements/check
 */
export const checkAchievements = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.user?.id;
    
    if (!userId) {
      res.status(401).json({ 
        success: false, 
        message: 'Non authentifié' 
      });
      return;
    }

    const result = await achievementService.checkAchievements(userId);

    res.json({
      success: true,
      data: {
        newlyUnlocked: result.newlyUnlocked.map(r => ({
          id: r.achievement.id,
          name: r.achievement.name,
          description: r.achievement.description,
          iconUrl: r.achievement.iconUrl,
          points: r.achievement.points,
          unlockedAt: r.unlockedAt
        })),
        totalPoints: result.totalPoints
      }
    });
  } catch (error) {
    logger.error('Erreur lors de la vérification des achievements', { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la vérification des achievements'
    });
  }
};

/**
 * Récupère les achievements d'un utilisateur spécifique (profil public)
 * 
 * GET /api/achievements/user/:userId
 */
export const getPublicUserAchievements = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    
    if (!userId) {
      res.status(400).json({ 
        success: false, 
        message: 'ID utilisateur requis' 
      });
      return;
    }

    const achievements = await achievementService.getUserAchievements(userId);
    
    // Filtrer pour ne montrer que les achievements débloqués (profil public)
    const unlockedAchievements = achievements.filter(a => a.unlocked);

    res.json({
      success: true,
      data: unlockedAchievements
    });
  } catch (error) {
    logger.error('Erreur lors de la récupération des achievements publics', { error });
    res.status(500).json({
      success: false,
      message: 'Erreur lors de la récupération des achievements'
    });
  }
};

export default {
  getUserAchievements,
  getAchievementsSummary,
  getUserPoints,
  checkAchievements,
  getPublicUserAchievements
};