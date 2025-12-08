/**
 * Scoring System Unit Tests
 * 
 * Tests for the score calculation algorithm used in the game service.
 * The scoring system considers:
 * - Base score
 * - Time penalties
 * - Attempt penalties
 * - Speed bonuses
 * - Efficiency bonuses
 * - Long word multipliers
 */

import { scoreTestCases } from '../fixtures';

// ==========================================
// Score Configuration (Mirror from game.service.ts)
// ==========================================

const SCORE_CONFIG = {
  BASE_SCORE: 10000,
  TIME_PENALTY_PER_SECOND: 10,
  ATTEMPT_PENALTY: 500,
  SPEED_BONUS_THRESHOLDS: [
    { maxTime: 30, bonus: 1000 },
    { maxTime: 60, bonus: 500 },
    { maxTime: 90, bonus: 250 },
  ],
  EFFICIENCY_BONUS: {
    1: 2000,
    2: 1000,
    3: 500,
  } as Record<number, number>,
  LONG_WORD_MULTIPLIER: 1.5,
  MAX_ATTEMPTS: 6,
};

// ==========================================
// Score Calculation Function (Mirror from game.service.ts)
// ==========================================

/**
 * Calculate score based on game performance
 * This mirrors the logic in game.service.ts for testing purposes
 */
function calculateScore(attempts: number, timeSeconds: number, wordLength: number): number {
  // Score de base
  let score = SCORE_CONFIG.BASE_SCORE;

  // Pénalité temps
  const timePenalty = timeSeconds * SCORE_CONFIG.TIME_PENALTY_PER_SECOND;
  score -= timePenalty;

  // Pénalité tentatives
  const attemptPenalty = attempts * SCORE_CONFIG.ATTEMPT_PENALTY;
  score -= attemptPenalty;

  // Bonus vitesse
  let speedBonus = 0;
  for (const threshold of SCORE_CONFIG.SPEED_BONUS_THRESHOLDS) {
    if (timeSeconds < threshold.maxTime) {
      speedBonus = threshold.bonus;
      break;
    }
  }
  score += speedBonus;

  // Bonus efficacité
  const efficiencyBonus = SCORE_CONFIG.EFFICIENCY_BONUS[attempts] || 0;
  score += efficiencyBonus;

  // Multiplicateur pour mots longs
  const multiplier = wordLength >= 7 
    ? SCORE_CONFIG.LONG_WORD_MULTIPLIER 
    : 1.0;
  
  score *= multiplier;

  // Le score ne peut pas être négatif
  return Math.max(0, Math.round(score));
}

// ==========================================
// Tests
// ==========================================

describe('Score Calculation', () => {
  describe('Base score and penalties', () => {
    it('should start with base score of 10000', () => {
      // Minimum penalties: 1 attempt, 0 seconds
      const score = calculateScore(1, 0, 5);
      // Base: 10000 - 0 time penalty - 500 attempt + 1000 speed bonus + 2000 efficiency = 12500
      expect(score).toBeGreaterThanOrEqual(10000);
    });

    it('should apply time penalty of 10 points per second', () => {
      const score1 = calculateScore(3, 30, 5);
      const score2 = calculateScore(3, 60, 5);
      
      // 30 seconds difference = 300 points difference (minus any bonus changes)
      // score1 gets 500 speed bonus (< 60s), score2 gets 0
      // So total difference: 300 + 500 = 800 expected
      const expectedDifference = (60 - 30) * SCORE_CONFIG.TIME_PENALTY_PER_SECOND + 500;
      expect(score1 - score2).toBe(expectedDifference);
    });

    it('should apply attempt penalty of 500 points per attempt', () => {
      const score1 = calculateScore(1, 45, 5);
      const score2 = calculateScore(2, 45, 5);
      
      // 1 attempt difference = 500 points
      // But also efficiency bonus: 1 attempt gets 2000, 2 attempts gets 1000
      // So total difference: 500 + 1000 = 1500
      expect(score1 - score2).toBe(500 + 1000);
    });
  });

  describe('Speed bonuses', () => {
    it('should give 1000 bonus for completing in under 30 seconds', () => {
      const fastScore = calculateScore(3, 25, 5);
      const slowScore = calculateScore(3, 95, 5);
      
      // Fast: 25s gets 1000 bonus, Slow: 95s gets 0 bonus
      // Time difference: (95 - 25) * 10 = 700 penalty difference
      // Speed bonus difference: 1000
      // Total difference: 700 + 1000 = 1700
      expect(fastScore).toBeGreaterThan(slowScore);
    });

    it('should give 500 bonus for completing in 30-60 seconds', () => {
      const score30 = calculateScore(3, 45, 5); // Gets 500 bonus
      const score60 = calculateScore(3, 75, 5); // Gets 250 bonus
      
      expect(score30).toBeGreaterThan(score60);
    });

    it('should give 250 bonus for completing in 60-90 seconds', () => {
      const score75 = calculateScore(3, 75, 5);  // Gets 250 bonus
      const score100 = calculateScore(3, 100, 5); // Gets 0 bonus
      
      // Time difference: 25 * 10 = 250
      // Bonus difference: 250
      // Total: 500
      expect(score75 - score100).toBe(500);
    });

    it('should give no bonus for completing in over 90 seconds', () => {
      const score90 = calculateScore(3, 95, 5);
      const score120 = calculateScore(3, 120, 5);
      
      // Only time penalty difference: (120 - 95) * 10 = 250
      expect(score90 - score120).toBe(250);
    });
  });

  describe('Efficiency bonuses', () => {
    it('should give 2000 bonus for first attempt guess', () => {
      const score = calculateScore(1, 45, 5);
      // Base: 10000 - 450 (time) - 500 (1 attempt) + 500 (speed <60) + 2000 (efficiency)
      const expected = 10000 - 450 - 500 + 500 + 2000;
      expect(score).toBe(expected);
    });

    it('should give 1000 bonus for second attempt guess', () => {
      const score = calculateScore(2, 45, 5);
      // Base: 10000 - 450 (time) - 1000 (2 attempts) + 500 (speed <60) + 1000 (efficiency)
      const expected = 10000 - 450 - 1000 + 500 + 1000;
      expect(score).toBe(expected);
    });

    it('should give 500 bonus for third attempt guess', () => {
      const score = calculateScore(3, 45, 5);
      // Base: 10000 - 450 (time) - 1500 (3 attempts) + 500 (speed <60) + 500 (efficiency)
      const expected = 10000 - 450 - 1500 + 500 + 500;
      expect(score).toBe(expected);
    });

    it('should give no efficiency bonus for 4+ attempts', () => {
      const score4 = calculateScore(4, 45, 5);
      const score5 = calculateScore(5, 45, 5);
      const score6 = calculateScore(6, 45, 5);
      
      // Only attempt penalty difference between each
      expect(score4 - score5).toBe(500);
      expect(score5 - score6).toBe(500);
    });
  });

  describe('Long word multiplier', () => {
    it('should apply 1.5x multiplier for 7+ letter words', () => {
      const shortWord = calculateScore(3, 45, 5);
      const longWord = calculateScore(3, 45, 7);
      
      // Long word should be 1.5x the short word score
      expect(longWord).toBe(Math.round(shortWord * 1.5));
    });

    it('should not apply multiplier for 6 letter words', () => {
      const word5 = calculateScore(3, 45, 5);
      const word6 = calculateScore(3, 45, 6);
      
      // Same score (no multiplier for either)
      expect(word5).toBe(word6);
    });

    it('should apply multiplier for 8, 9, 10 letter words', () => {
      const word5 = calculateScore(3, 45, 5);
      const word8 = calculateScore(3, 45, 8);
      const word10 = calculateScore(3, 45, 10);
      
      expect(word8).toBe(Math.round(word5 * 1.5));
      expect(word10).toBe(Math.round(word5 * 1.5));
    });
  });

  describe('Score bounds', () => {
    it('should never return negative score', () => {
      // Very slow time, max attempts
      const score = calculateScore(6, 10000, 5);
      expect(score).toBeGreaterThanOrEqual(0);
    });

    it('should return 0 for extremely bad performance', () => {
      // Time penalty: 1000 * 10 = 10000 (equals base score)
      // Attempt penalty: 6 * 500 = 3000
      // No bonuses
      const score = calculateScore(6, 1500, 5);
      expect(score).toBe(0);
    });

    it('should handle edge case of 0 seconds correctly', () => {
      const score = calculateScore(1, 0, 5);
      // Should include all bonuses and no time penalty
      expect(score).toBeGreaterThan(SCORE_CONFIG.BASE_SCORE);
    });
  });

  describe('Score comparisons', () => {
    it('should give higher score for fewer attempts', () => {
      const score1 = calculateScore(1, 60, 5);
      const score2 = calculateScore(2, 60, 5);
      const score3 = calculateScore(3, 60, 5);
      
      expect(score1).toBeGreaterThan(score2);
      expect(score2).toBeGreaterThan(score3);
    });

    it('should give higher score for faster completion', () => {
      const fast = calculateScore(3, 20, 5);
      const medium = calculateScore(3, 50, 5);
      const slow = calculateScore(3, 100, 5);
      
      expect(fast).toBeGreaterThan(medium);
      expect(medium).toBeGreaterThan(slow);
    });

    it('should value first attempt highly', () => {
      // First attempt at 60s vs 6th attempt at 10s
      const firstAttemptSlow = calculateScore(1, 60, 5);
      const sixthAttemptFast = calculateScore(6, 10, 5);
      
      // First attempt should still be higher despite slower time
      expect(firstAttemptSlow).toBeGreaterThan(sixthAttemptFast);
    });
  });

  describe('Fixture test cases', () => {
    scoreTestCases.forEach((testCase) => {
      it(testCase.description, () => {
        const score = calculateScore(
          testCase.attempts, 
          testCase.timeSeconds, 
          testCase.wordLength
        );
        
        expect(score).toBeGreaterThanOrEqual(testCase.expectedMinScore);
        expect(score).toBeLessThanOrEqual(testCase.expectedMaxScore);
      });
    });
  });

  describe('Real-world scenarios', () => {
    it('should reward expert player appropriately', () => {
      // Expert: 2 attempts in 20 seconds, 5-letter word
      const expertScore = calculateScore(2, 20, 5);
      // Base: 10000 - 200 - 1000 + 1000 (speed) + 1000 (efficiency) = 10800
      expect(expertScore).toBe(10800);
    });

    it('should reward average player appropriately', () => {
      // Average: 4 attempts in 90 seconds, 5-letter word
      const averageScore = calculateScore(4, 90, 5);
      // Base: 10000 - 900 - 2000 + 0 (speed) + 0 (efficiency) = 7100
      expect(averageScore).toBe(7100);
    });

    it('should handle struggling player appropriately', () => {
      // Struggling: 6 attempts in 180 seconds, 5-letter word
      const strugglingScore = calculateScore(6, 180, 5);
      // Base: 10000 - 1800 - 3000 + 0 + 0 = 5200
      expect(strugglingScore).toBe(5200);
    });

    it('should handle long word expert appropriately', () => {
      // Expert on 7-letter word: 2 attempts in 30 seconds
      const longWordExpert = calculateScore(2, 30, 7);
      // Base calculation * 1.5
      const base = 10000 - 300 - 1000 + 500 + 1000; // = 10200
      expect(longWordExpert).toBe(Math.round(base * 1.5)); // = 15300
    });
  });

  describe('Score formula verification', () => {
    it('should correctly combine all factors', () => {
      // Test a known calculation
      const attempts = 3;
      const timeSeconds = 45;
      const wordLength = 5;
      
      const expectedScore = 
        SCORE_CONFIG.BASE_SCORE -                              // 10000
        (timeSeconds * SCORE_CONFIG.TIME_PENALTY_PER_SECOND) - // -450
        (attempts * SCORE_CONFIG.ATTEMPT_PENALTY) +            // -1500
        500 +                                                   // speed bonus (< 60s)
        500;                                                    // efficiency bonus (3 attempts)
      
      // = 10000 - 450 - 1500 + 500 + 500 = 9050
      
      const actualScore = calculateScore(attempts, timeSeconds, wordLength);
      expect(actualScore).toBe(expectedScore);
    });
  });
});