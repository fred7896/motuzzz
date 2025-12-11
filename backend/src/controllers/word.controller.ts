import { Request, Response } from 'express';
import { WordService } from '../services/word.service';

export class WordController {
  private wordService: WordService;

  constructor() {
    this.wordService = new WordService();
  }

  /**
   * Get daily word (public endpoint)
   * Returns the word of the day without authentication
   */
  getDailyWord = async (req: Request, res: Response): Promise<void> => {
    try {
      const dailyWord = await this.wordService.getDailyWord();

      if (!dailyWord) {
        res.status(404).json({
          success: false,
          message: 'No daily word available for today',
        });
        return;
      }

      // Return word info including first letter as a hint
      res.status(200).json({
        success: true,
        data: {
          date: dailyWord.date,
          difficulty: dailyWord.difficulty,
          // Don't send the actual word! Frontend will validate locally
          wordLength: dailyWord.word.length,
          firstLetter: dailyWord.word[0], // Send first letter as a hint
        },
      });
    } catch (error) {
      console.error('[WordController] Error getting daily word:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to get daily word',
      });
    }
  };

  /**
   * Verify a guess for the daily word (public endpoint)
   * This allows playing without authentication
   */
  verifyDailyGuess = async (req: Request, res: Response): Promise<void> => {
    try {
      const { guess } = req.body;

      if (!guess || typeof guess !== 'string') {
        res.status(400).json({
          success: false,
          message: 'Invalid guess',
        });
        return;
      }

      const dailyWord = await this.wordService.getDailyWord();

      if (!dailyWord) {
        res.status(404).json({
          success: false,
          message: 'No daily word available',
        });
        return;
      }

      // Compare guess with daily word
      const guessResult = this.wordService.compareGuess(guess.toUpperCase(), dailyWord.word);

      // Convert to frontend format (array of LetterResult)
      const result = guessResult.statuses.map((state, index) => ({
        letter: guessResult.guess[index],
        state,
        position: index,
      }));

      res.status(200).json({
        success: true,
        data: {
          result,
          isCorrect: guessResult.isCorrect,
        },
      });
    } catch (error) {
      console.error('[WordController] Error verifying guess:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to verify guess',
      });
    }
  };
}

export const wordController = new WordController();
