import { Request, Response } from 'express';
import leaderboardService from '../services/leaderboard.service';
import { logger } from '../utils/logger';

// ==========================================
// LEADERBOARD CONTROLLER
// ==========================================

/**
 * LeaderboardController handles all leaderboard-related HTTP requests
 */
class LeaderboardController {
  /**
   * Get daily leaderboard
   * GET /api/leaderboards/daily
   */
  async getDaily(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const entries = await leaderboardService.getLeaderboard('daily', undefined, limit + offset);
      const paginatedEntries = entries.slice(offset, offset + limit);

      // Get user's rank if authenticated
      let userRank = null;
      if (req.user) {
        const rankResult = await leaderboardService.getUserRank(req.user.id, 'daily');
        userRank = rankResult.rank;
      }

      res.json({
        success: true,
        data: {
          period: 'daily',
          entries: paginatedEntries,
          userRank,
          pagination: {
            page,
            limit,
            total: entries.length,
            totalPages: Math.ceil(entries.length / limit),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching daily leaderboard', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch daily leaderboard',
      });
    }
  }

  /**
   * Get weekly leaderboard
   * GET /api/leaderboards/weekly
   */
  async getWeekly(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const entries = await leaderboardService.getLeaderboard('weekly', undefined, limit + offset);
      const paginatedEntries = entries.slice(offset, offset + limit);

      // Get user's rank if authenticated
      let userRank = null;
      if (req.user) {
        const rankResult = await leaderboardService.getUserRank(req.user.id, 'weekly');
        userRank = rankResult.rank;
      }

      res.json({
        success: true,
        data: {
          period: 'weekly',
          entries: paginatedEntries,
          userRank,
          pagination: {
            page,
            limit,
            total: entries.length,
            totalPages: Math.ceil(entries.length / limit),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching weekly leaderboard', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch weekly leaderboard',
      });
    }
  }

  /**
   * Get monthly leaderboard
   * GET /api/leaderboards/monthly
   */
  async getMonthly(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const entries = await leaderboardService.getLeaderboard('monthly', undefined, limit + offset);
      const paginatedEntries = entries.slice(offset, offset + limit);

      // Get user's rank if authenticated
      let userRank = null;
      if (req.user) {
        const rankResult = await leaderboardService.getUserRank(req.user.id, 'monthly');
        userRank = rankResult.rank;
      }

      res.json({
        success: true,
        data: {
          period: 'monthly',
          entries: paginatedEntries,
          userRank,
          pagination: {
            page,
            limit,
            total: entries.length,
            totalPages: Math.ceil(entries.length / limit),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching monthly leaderboard', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch monthly leaderboard',
      });
    }
  }

  /**
   * Get all-time leaderboard
   * GET /api/leaderboards/alltime
   */
  async getAllTime(req: Request, res: Response) {
    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const entries = await leaderboardService.getLeaderboard('alltime', undefined, limit + offset);
      const paginatedEntries = entries.slice(offset, offset + limit);

      // Get user's rank if authenticated
      let userRank = null;
      if (req.user) {
        const rankResult = await leaderboardService.getUserRank(req.user.id, 'alltime');
        userRank = rankResult.rank;
      }

      res.json({
        success: true,
        data: {
          period: 'allTime',
          entries: paginatedEntries,
          userRank,
          pagination: {
            page,
            limit,
            total: entries.length,
            totalPages: Math.ceil(entries.length / limit),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching all-time leaderboard', { error });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch all-time leaderboard',
      });
    }
  }

  /**
   * Get friends leaderboard (requires authentication)
   * GET /api/leaderboards/friends
   */
  async getFriends(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
      }

      const limit = parseInt(req.query.limit as string) || 50;
      const entries = await leaderboardService.getFriendsLeaderboard(req.user.id, limit);

      // Find user's rank in friends leaderboard
      const userRank = entries.findIndex((e) => e.userId === req.user!.id) + 1 || null;

      res.json({
        success: true,
        data: {
          period: 'friends',
          entries,
          userRank,
        },
      });
    } catch (error: any) {
      logger.error('Error fetching friends leaderboard', { error, userId: req.user?.id });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch friends leaderboard',
      });
    }
  }

  /**
   * Get current user's rank across all leaderboards (requires authentication)
   * GET /api/leaderboards/me
   */
  async getMyRanks(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required',
        });
      }

      const ranks = await leaderboardService.getAllUserRanks(req.user.id);

      // Also get friends rank
      const friendsLeaderboard = await leaderboardService.getFriendsLeaderboard(req.user.id, 100);
      const friendsRank = friendsLeaderboard.findIndex((e) => e.userId === req.user!.id) + 1 || null;

      res.json({
        success: true,
        data: {
          userId: req.user.id,
          username: req.user.username,
          ranks: {
            daily: ranks.daily,
            weekly: ranks.weekly,
            monthly: ranks.monthly,
            allTime: ranks.alltime,
            friends: {
              rank: friendsRank,
              entry: friendsLeaderboard.find((e) => e.userId === req.user!.id) || null,
            },
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching user ranks', { error, userId: req.user?.id });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch your rankings',
      });
    }
  }

  /**
   * Get leaderboard by type (generic endpoint)
   * GET /api/leaderboards/:type
   */
  async getByType(req: Request, res: Response) {
    try {
      const { type } = req.params;
      const validTypes = ['daily', 'weekly', 'monthly', 'alltime'];

      if (!validTypes.includes(type.toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: `Invalid leaderboard type. Valid types are: ${validTypes.join(', ')}`,
        });
      }

      const limit = parseInt(req.query.limit as string) || 100;
      const page = parseInt(req.query.page as string) || 1;
      const offset = (page - 1) * limit;

      const entries = await leaderboardService.getLeaderboard(type, undefined, limit + offset);
      const paginatedEntries = entries.slice(offset, offset + limit);

      // Get user's rank if authenticated
      let userRank = null;
      if (req.user) {
        const rankResult = await leaderboardService.getUserRank(req.user.id, type);
        userRank = rankResult.rank;
      }

      res.json({
        success: true,
        data: {
          period: type === 'alltime' ? 'allTime' : type,
          entries: paginatedEntries,
          userRank,
          pagination: {
            page,
            limit,
            total: entries.length,
            totalPages: Math.ceil(entries.length / limit),
          },
        },
      });
    } catch (error: any) {
      logger.error('Error fetching leaderboard', { error, type: req.params.type });
      res.status(500).json({
        success: false,
        message: 'Failed to fetch leaderboard',
      });
    }
  }
}

export default new LeaderboardController();