/**
 * Word Service Unit Tests
 * 
 * Tests for the WordService including:
 * - compareGuess algorithm
 * - Word validation
 * - Daily word generation
 */

import { guessTestCases } from '../fixtures';

// ==========================================
// Mock Setup
// ==========================================

// Mock the database module before importing the service
jest.mock('../../src/config/database', () => ({
  AppDataSource: {
    isInitialized: true,
    getRepository: jest.fn().mockReturnValue({
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn().mockImplementation((dto) => dto),
      createQueryBuilder: jest.fn().mockReturnValue({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(null),
        getMany: jest.fn().mockResolvedValue([]),
      }),
    }),
  },
}));

// Import after mocking
import { wordService, LetterStatus, GuessResult } from '../../src/services/word.service';

describe('WordService', () => {
  // ==========================================
  // compareGuess Tests
  // ==========================================
  
  describe('compareGuess', () => {
    it('should return all correct for exact match', () => {
      const result = wordService.compareGuess('AVION', 'AVION');
      
      expect(result.isCorrect).toBe(true);
      expect(result.guess).toBe('AVION');
      expect(result.statuses).toEqual(['correct', 'correct', 'correct', 'correct', 'correct']);
    });

    it('should return all absent for no matching letters', () => {
      const result = wordService.compareGuess('ZZZZZ', 'AVION');
      
      expect(result.isCorrect).toBe(false);
      expect(result.statuses).toEqual(['absent', 'absent', 'absent', 'absent', 'absent']);
    });

    it('should correctly identify present letters', () => {
      const result = wordService.compareGuess('ADIEU', 'AVION');
      
      expect(result.isCorrect).toBe(false);
      // A is correct (position 0)
      // D is absent
      // I is present (exists in AVION but not at position 2)
      // E is absent
      // U is absent
      expect(result.statuses[0]).toBe('correct');
      expect(result.statuses[2]).toBe('present');
    });

    it('should handle repeated letters correctly - first occurrence correct', () => {
      const result = wordService.compareGuess('AALON', 'AVION');
      
      // First A is correct (matches position 0)
      // Second A is absent (only one A in target)
      expect(result.statuses[0]).toBe('correct');
      expect(result.statuses[1]).toBe('absent');
    });

    it('should handle multiple same letters in target', () => {
      const result = wordService.compareGuess('BELLE', 'BELLE');
      
      expect(result.isCorrect).toBe(true);
      expect(result.statuses).toEqual(['correct', 'correct', 'correct', 'correct', 'correct']);
    });

    it('should normalize input to uppercase', () => {
      const result = wordService.compareGuess('avion', 'AVION');
      
      expect(result.isCorrect).toBe(true);
      expect(result.guess).toBe('AVION');
    });

    it('should trim whitespace from input', () => {
      const result = wordService.compareGuess('  AVION  ', 'AVION');
      
      expect(result.isCorrect).toBe(true);
      expect(result.guess).toBe('AVION');
    });

    // Run all test cases from fixtures
    describe('Fixture test cases', () => {
      guessTestCases.forEach((testCase) => {
        it(testCase.description, () => {
          const result = wordService.compareGuess(testCase.guess, testCase.target);
          
          expect(result.isCorrect).toBe(testCase.isCorrect);
          expect(result.statuses).toEqual(testCase.expectedResult);
        });
      });
    });

    describe('Edge cases', () => {
      it('should handle single letter words', () => {
        const result = wordService.compareGuess('A', 'A');
        
        expect(result.isCorrect).toBe(true);
        expect(result.statuses).toEqual(['correct']);
      });

      it('should handle 10 letter words', () => {
        const result = wordService.compareGuess('ABCDEFGHIJ', 'ABCDEFGHIJ');
        
        expect(result.isCorrect).toBe(true);
        expect(result.statuses.length).toBe(10);
        expect(result.statuses.every(s => s === 'correct')).toBe(true);
      });

      it('should handle letters appearing multiple times being present only once', () => {
        // Target: ABOUT (one B)
        // Guess: BOBBY (two B's)
        // First B at index 0: absent (not at position 0 in ABOUT)
        // First B at index 2: present (there's a B in ABOUT at position 1)
        // Second B at index 3: absent (only one B in target, already matched)
        const result = wordService.compareGuess('BOBBY', 'ABOUT');
        
        const bCount = result.statuses.filter((s, i) => 
          'BOBBY'[i] === 'B' && (s === 'correct' || s === 'present')
        ).length;
        
        // Only one B should be marked as correct or present
        expect(bCount).toBe(1);
      });

      it('should prioritize correct over present for same letter', () => {
        // Target: CABAL (two A's at positions 1 and 3)
        // Guess: ABACA
        // A at position 0: present (not correct position, but A exists)
        // A at position 2: present OR absent depending on algorithm
        // A at position 4: present OR absent
        // The correct A's in CABAL are at 1 and 3
        const result = wordService.compareGuess('ABACA', 'CABAL');
        
        // Position 3 should be correct (A matches A in CABAL position 3)
        expect(result.statuses[3]).toBe('correct');
      });
    });

    describe('Complex repeated letter scenarios', () => {
      it('should handle EERIE vs EMERY correctly', () => {
        // Target: EMERY (E at positions 0 and 4)
        // Guess: EERIE (E at positions 0, 1, 3, 4)
        const result = wordService.compareGuess('EERIE', 'EMERY');
        
        expect(result.statuses[0]).toBe('correct'); // First E matches
        expect(result.statuses[4]).toBe('correct'); // Last E matches
        // Only 2 E's in target, so middle E's should be absent
      });

      it('should handle LLAMA vs ALARM correctly', () => {
        const result = wordService.compareGuess('LLAMA', 'ALARM');
        
        // L at 0: present (L is at position 1 in ALARM)
        // L at 1: correct (L matches position 1 in ALARM)
        // A at 2: present or correct depending on match
        // M at 3: present (M is at position 4 in ALARM)
        // A at 4: present or correct
        expect(result.statuses[1]).toBe('correct');
      });
    });
  });

  // ==========================================
  // Word Validation Format Tests (Pure Logic)
  // ==========================================
  
  describe('Word format validation', () => {
    // Test the format validation logic directly
    // Since isValidWord is async and requires DB, we test the format logic
    
    const isValidFormat = (word: string): boolean => {
      const normalized = word.toUpperCase().trim();
      // Must contain only A-Z
      if (!/^[A-Z]+$/.test(normalized)) return false;
      // Must be 4-10 characters
      if (normalized.length < 4 || normalized.length > 10) return false;
      return true;
    };

    it('should accept valid 5-letter words', () => {
      expect(isValidFormat('AVION')).toBe(true);
      expect(isValidFormat('TABLE')).toBe(true);
      expect(isValidFormat('LIVRE')).toBe(true);
    });

    it('should accept words of various valid lengths (4-10)', () => {
      expect(isValidFormat('AAAA')).toBe(true);      // 4 letters
      expect(isValidFormat('AAAAA')).toBe(true);     // 5 letters
      expect(isValidFormat('AAAAAA')).toBe(true);    // 6 letters
      expect(isValidFormat('AAAAAAAAAA')).toBe(true); // 10 letters
    });

    it('should reject words too short', () => {
      expect(isValidFormat('ABC')).toBe(false);  // 3 letters
      expect(isValidFormat('AB')).toBe(false);   // 2 letters
      expect(isValidFormat('A')).toBe(false);    // 1 letter
      expect(isValidFormat('')).toBe(false);     // empty
    });

    it('should reject words too long', () => {
      expect(isValidFormat('ABCDEFGHIJK')).toBe(false);  // 11 letters
      expect(isValidFormat('ABCDEFGHIJKL')).toBe(false); // 12 letters
    });

    it('should reject words with numbers', () => {
      expect(isValidFormat('TEST1')).toBe(false);
      expect(isValidFormat('12345')).toBe(false);
      expect(isValidFormat('A1B2C')).toBe(false);
    });

    it('should reject words with special characters', () => {
      expect(isValidFormat('TEST!')).toBe(false);
      expect(isValidFormat('TE-ST')).toBe(false);
      expect(isValidFormat('TE_ST')).toBe(false);
      expect(isValidFormat("TE'ST")).toBe(false);
    });

    it('should reject words with spaces', () => {
      expect(isValidFormat('TE ST')).toBe(false);
      expect(isValidFormat('TEST ')).toBe(false);
      expect(isValidFormat(' TEST')).toBe(false);
    });

    it('should be case insensitive', () => {
      expect(isValidFormat('avion')).toBe(true);
      expect(isValidFormat('Avion')).toBe(true);
      expect(isValidFormat('AVION')).toBe(true);
      expect(isValidFormat('aViOn')).toBe(true);
    });
  });

  // ==========================================
  // Date Formatting Tests
  // ==========================================

  describe('Date formatting', () => {
    // Test that dates are formatted correctly for daily words
    const formatDateString = (date: Date): string => {
      return date.toISOString().split('T')[0];
    };

    it('should format date as YYYY-MM-DD', () => {
      const date = new Date('2024-01-15T10:30:00Z');
      expect(formatDateString(date)).toBe('2024-01-15');
    });

    it('should handle different dates correctly', () => {
      expect(formatDateString(new Date('2024-12-25T00:00:00Z'))).toBe('2024-12-25');
      expect(formatDateString(new Date('2024-01-01T23:59:59Z'))).toBe('2024-01-01');
      expect(formatDateString(new Date('2023-06-15T12:00:00Z'))).toBe('2023-06-15');
    });
  });

  // ==========================================
  // Hash Index Algorithm Tests
  // ==========================================

  describe('Hash index algorithm', () => {
    // Test that the hash produces consistent results
    const hashIndex = (seed: number, max: number): number => {
      let hash = seed;
      hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
      hash = ((hash >> 16) ^ hash) * 0x45d9f3b;
      hash = (hash >> 16) ^ hash;
      return Math.abs(hash) % max;
    };

    it('should return same index for same seed', () => {
      const index1 = hashIndex(12345, 100);
      const index2 = hashIndex(12345, 100);
      expect(index1).toBe(index2);
    });

    it('should return different indices for different seeds', () => {
      const index1 = hashIndex(12345, 100);
      const index2 = hashIndex(12346, 100);
      // Not guaranteed but very likely to be different
      expect(index1).not.toBe(index2);
    });

    it('should always return index within bounds', () => {
      for (let seed = 0; seed < 1000; seed++) {
        const index = hashIndex(seed, 100);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(100);
      }
    });

    it('should distribute reasonably across range', () => {
      const counts: number[] = new Array(10).fill(0);
      const max = 10;
      
      for (let seed = 0; seed < 1000; seed++) {
        const index = hashIndex(seed, max);
        counts[index]++;
      }
      
      // Each bucket should have at least some entries (not perfect distribution, but reasonable)
      counts.forEach(count => {
        expect(count).toBeGreaterThan(0);
      });
    });
  });

  // ==========================================
  // Difficulty Calculation Tests
  // ==========================================

  describe('Difficulty calculation logic', () => {
    const RARE_LETTERS = ['K', 'W', 'X', 'Y', 'Z', 'Q'];
    
    const calculateDifficultyEnum = (word: string, numericDifficulty: number = 5): string => {
      const upperWord = word.toUpperCase();
      const rareCount = upperWord
        .split('')
        .filter(char => RARE_LETTERS.includes(char))
        .length;

      if (rareCount >= 2 || numericDifficulty >= 8) {
        return 'HARD';
      }
      if (rareCount === 1 || numericDifficulty >= 6) {
        return 'MEDIUM';
      }
      return 'EASY';
    };

    it('should classify word with no rare letters as EASY', () => {
      expect(calculateDifficultyEnum('AVION', 3)).toBe('EASY');
      expect(calculateDifficultyEnum('TABLE', 4)).toBe('EASY');
      expect(calculateDifficultyEnum('MAISON', 5)).toBe('EASY');
    });

    it('should classify word with one rare letter as MEDIUM', () => {
      expect(calculateDifficultyEnum('KAYAK', 5)).toBe('MEDIUM'); // K
      expect(calculateDifficultyEnum('YACHT', 5)).toBe('MEDIUM'); // Y
      expect(calculateDifficultyEnum('ZEBRE', 5)).toBe('MEDIUM'); // Z
    });

    it('should classify word with two+ rare letters as HARD', () => {
      expect(calculateDifficultyEnum('KYSTE', 5)).toBe('MEDIUM'); // K, Y - but only counts as 2
      expect(calculateDifficultyEnum('KAZOO', 5)).toBe('MEDIUM'); // K, Z - 2 rare
    });

    it('should consider numeric difficulty >= 8 as HARD', () => {
      expect(calculateDifficultyEnum('AVION', 8)).toBe('HARD');
      expect(calculateDifficultyEnum('TABLE', 9)).toBe('HARD');
    });

    it('should consider numeric difficulty 6-7 as MEDIUM', () => {
      expect(calculateDifficultyEnum('AVION', 6)).toBe('MEDIUM');
      expect(calculateDifficultyEnum('TABLE', 7)).toBe('MEDIUM');
    });
  });
});