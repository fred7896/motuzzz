import { Router } from 'express';
import leaderboardController from '../controllers/leaderboard.controller';
import { authenticate, optionalAuthenticate } from '../middleware/auth.middleware';

const router = Router();

// ==========================================
// LEADERBOARD ROUTES
// ==========================================

/**
 * @route   GET /api/leaderboards/daily
 * @desc    Get daily leaderboard
 * @access  Public (user rank included if authenticated)
 */
router.get('/daily', optionalAuthenticate, leaderboardController.getDaily);

/**
 * @route   GET /api/leaderboards/weekly
 * @desc    Get weekly leaderboard
 * @access  Public (user rank included if authenticated)
 */
router.get('/weekly', optionalAuthenticate, leaderboardController.getWeekly);

/**
 * @route   GET /api/leaderboards/monthly
 * @desc    Get monthly leaderboard
 * @access  Public (user rank included if authenticated)
 */
router.get('/monthly', optionalAuthenticate, leaderboardController.getMonthly);

/**
 * @route   GET /api/leaderboards/alltime
 * @desc    Get all-time leaderboard
 * @access  Public (user rank included if authenticated)
 */
router.get('/alltime', optionalAuthenticate, leaderboardController.getAllTime);

/**
 * @route   GET /api/leaderboards/friends
 * @desc    Get friends leaderboard
 * @access  Private (requires authentication)
 */
router.get('/friends', authenticate, leaderboardController.getFriends);

/**
 * @route   GET /api/leaderboards/me
 * @desc    Get current user's rank across all leaderboards
 * @access  Private (requires authentication)
 */
router.get('/me', authenticate, leaderboardController.getMyRanks);

/**
 * @route   GET /api/leaderboards/:type
 * @desc    Get leaderboard by type (daily, weekly, monthly, alltime)
 * @access  Public (user rank included if authenticated)
 */
router.get('/:type', optionalAuthenticate, leaderboardController.getByType);

export default router;