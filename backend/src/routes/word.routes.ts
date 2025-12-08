import { Router } from 'express';
import { wordController } from '../controllers/word.controller';

const router = Router();

/**
 * @route   GET /api/words/daily
 * @desc    Get daily word info (public)
 * @access  Public
 */
router.get('/daily', wordController.getDailyWord);

/**
 * @route   POST /api/words/daily/verify
 * @desc    Verify a guess against daily word (public)
 * @access  Public
 */
router.post('/daily/verify', wordController.verifyDailyGuess);

export default router;
