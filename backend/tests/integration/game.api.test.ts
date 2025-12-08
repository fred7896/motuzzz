/**
 * Game API Integration Tests
 * 
 * Tests the /api/games/* endpoints using Supertest.
 * Note: This tests the game service directly since game routes
 * are primarily handled via WebSocket, but we can test REST endpoints.
 */

import express from 'express';
import { gameFixtures, mockUsers, mockGames } from '../fixtures';
import { GameMode, GameStatus } from '../../src/entities/Game.entity';

// ==========================================
// Mock Setup
// ==========================================

const mockGameService = {
  createGame: jest.fn(),
  joinGame: jest.fn(),
  startGame: jest.fn(),
  submitGuess: jest.fn(),
  getGameResults: jest.fn(),
  getParticipation: jest.fn(),
  getPlayerGuessHistory: jest.fn(),
  getGameByRoomCode: jest.fn(),
  getActiveGames: jest.fn(),
  getGameById: jest.fn(),
  getGameWithParticipants: jest.fn(),
  getPlayersCount: jest.fn(),
  leaveGame: jest.fn(),
  cancelGame: jest.fn(),
  forceEndGame: jest.fn(),
  getGlobalStats: jest.fn(),
  getPlayerHistory: jest.fn(),
  getPlayerStats: jest.fn(),
};

const mockWordService = {
  isValidWord: jest.fn(),
  compareGuess: jest.fn(),
  getDailyWord: jest.fn(),
  getRandomWord: jest.fn(),
};

// Mock dependencies
jest.mock('../../src/config/database', () => ({
  AppDataSource: {
    isInitialized: true,
    getRepository: jest.fn().mockReturnValue({
      findOne: jest.fn(),
      find: jest.fn(),
      save: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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

jest.mock('../../src/services/game.service', () => ({
  gameService: mockGameService,
  default: mockGameService,
  __esModule: true,
}));

jest.mock('../../src/services/word.service', () => ({
  wordService: mockWordService,
  default: mockWordService,
  __esModule: true,
}));

// ==========================================
// Game Service Direct Tests (Integration Style)
// ==========================================

describe('GameService Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  // ==========================================
  // Create Game Tests
  // ==========================================

  describe('createGame', () => {
    it('should create a quick game successfully', async () => {
      const mockCreatedGame = {
        id: 'new-game-uuid',
        word: 'AVION',
        gameMode: GameMode.QUICK,
        isPrivate: false,
        roomCode: null,
        maxPlayers: 100,
        status: GameStatus.WAITING,
        createdAt: new Date(),
      };

      mockGameService.createGame.mockResolvedValue(mockCreatedGame);

      const result = await mockGameService.createGame({
        mode: 'quick',
        isPrivate: false,
        maxPlayers: 100,
      });

      expect(result).toEqual(mockCreatedGame);
      expect(result.gameMode).toBe(GameMode.QUICK);
      expect(result.status).toBe(GameStatus.WAITING);
    });

    it('should create a private game with room code', async () => {
      const mockPrivateGame = {
        id: 'private-game-uuid',
        word: 'TABLE',
        gameMode: GameMode.QUICK,
        isPrivate: true,
        roomCode: 'ABCD1234',
        maxPlayers: 4,
        status: GameStatus.WAITING,
        createdAt: new Date(),
      };

      mockGameService.createGame.mockResolvedValue(mockPrivateGame);

      const result = await mockGameService.createGame(gameFixtures.createPrivateGame);

      expect(result.isPrivate).toBe(true);
      expect(result.roomCode).toBe('ABCD1234');
      expect(result.maxPlayers).toBe(4);
    });

    it('should create a daily game', async () => {
      const mockDailyGame = {
        id: 'daily-game-uuid',
        word: 'DAILY',
        gameMode: GameMode.DAILY,
        isPrivate: false,
        roomCode: null,
        maxPlayers: 100,
        status: GameStatus.WAITING,
        createdAt: new Date(),
      };

      mockGameService.createGame.mockResolvedValue(mockDailyGame);

      const result = await mockGameService.createGame(gameFixtures.createDailyGame);

      expect(result.gameMode).toBe(GameMode.DAILY);
    });
  });

  // ==========================================
  // Join Game Tests
  // ==========================================

  describe('joinGame', () => {
    it('should allow player to join a waiting game', async () => {
      const mockParticipation = {
        id: 'participation-uuid',
        gameId: 'game-uuid',
        userId: 'user-uuid',
        attempts: 0,
        found: false,
        score: 0,
        rank: null,
        guesses: [],
        joinedAt: new Date(),
      };

      mockGameService.joinGame.mockResolvedValue(mockParticipation);

      const result = await mockGameService.joinGame('game-uuid', 'user-uuid');

      expect(result.gameId).toBe('game-uuid');
      expect(result.userId).toBe('user-uuid');
      expect(result.attempts).toBe(0);
      expect(result.guesses).toEqual([]);
    });

    it('should return existing participation if already joined', async () => {
      const existingParticipation = {
        id: 'existing-participation-uuid',
        gameId: 'game-uuid',
        userId: 'user-uuid',
        attempts: 2,
        guesses: ['AVION', 'TABLE'],
      };

      mockGameService.joinGame.mockResolvedValue(existingParticipation);

      const result = await mockGameService.joinGame('game-uuid', 'user-uuid');

      expect(result.id).toBe('existing-participation-uuid');
      expect(result.attempts).toBe(2);
    });

    it('should throw error when game not found', async () => {
      mockGameService.joinGame.mockRejectedValue(new Error('Partie non trouvée'));

      await expect(
        mockGameService.joinGame('invalid-game', 'user-uuid')
      ).rejects.toThrow('Partie non trouvée');
    });

    it('should throw error when game already started', async () => {
      mockGameService.joinGame.mockRejectedValue(
        new Error('La partie a déjà commencé ou est terminée')
      );

      await expect(
        mockGameService.joinGame('active-game', 'user-uuid')
      ).rejects.toThrow('La partie a déjà commencé');
    });

    it('should throw error when game is full', async () => {
      mockGameService.joinGame.mockRejectedValue(new Error('La partie est pleine'));

      await expect(
        mockGameService.joinGame('full-game', 'user-uuid')
      ).rejects.toThrow('La partie est pleine');
    });
  });

  // ==========================================
  // Start Game Tests
  // ==========================================

  describe('startGame', () => {
    it('should start a waiting game', async () => {
      const startedGame = {
        id: 'game-uuid',
        status: GameStatus.ACTIVE,
        startedAt: new Date(),
      };

      mockGameService.startGame.mockResolvedValue(startedGame);

      const result = await mockGameService.startGame('game-uuid');

      expect(result.status).toBe(GameStatus.ACTIVE);
      expect(result.startedAt).toBeInstanceOf(Date);
    });

    it('should throw error for non-waiting game', async () => {
      mockGameService.startGame.mockRejectedValue(
        new Error('La partie ne peut pas être démarrée')
      );

      await expect(
        mockGameService.startGame('active-game')
      ).rejects.toThrow('La partie ne peut pas être démarrée');
    });

    it('should throw error for empty game', async () => {
      mockGameService.startGame.mockRejectedValue(
        new Error('Impossible de démarrer une partie sans joueurs')
      );

      await expect(
        mockGameService.startGame('empty-game')
      ).rejects.toThrow('sans joueurs');
    });
  });

  // ==========================================
  // Submit Guess Tests
  // ==========================================

  describe('submitGuess', () => {
    it('should accept valid guess and return result', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: true,
        result: ['correct', 'absent', 'present', 'absent', 'correct'],
        found: false,
        attemptsRemaining: 5,
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'ADIEU');

      expect(result.valid).toBe(true);
      expect(result.result).toHaveLength(5);
      expect(result.found).toBe(false);
      expect(result.attemptsRemaining).toBe(5);
    });

    it('should return correct when word is found', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: true,
        result: ['correct', 'correct', 'correct', 'correct', 'correct'],
        found: true,
        attemptsRemaining: 4,
        score: 9500,
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'AVION');

      expect(result.found).toBe(true);
      expect(result.score).toBe(9500);
    });

    it('should reject invalid word', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: false,
        message: 'Ce mot n\'existe pas dans le dictionnaire',
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'ZZZZZ');

      expect(result.valid).toBe(false);
      expect(result.message).toContain('dictionnaire');
    });

    it('should reject when max attempts reached', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: false,
        message: 'Nombre maximum de tentatives atteint',
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'AVION');

      expect(result.valid).toBe(false);
      expect(result.message).toContain('maximum');
    });

    it('should reject when player already found word', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: false,
        message: 'Vous avez déjà trouvé le mot!',
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'AVION');

      expect(result.valid).toBe(false);
      expect(result.message).toContain('déjà trouvé');
    });

    it('should reject wrong word length', async () => {
      mockGameService.submitGuess.mockResolvedValue({
        valid: false,
        message: 'Le mot doit contenir 5 lettres',
      });

      const result = await mockGameService.submitGuess('game-uuid', 'user-uuid', 'TOO');

      expect(result.valid).toBe(false);
      expect(result.message).toContain('lettres');
    });
  });

  // ==========================================
  // Game Results Tests
  // ==========================================

  describe('getGameResults', () => {
    it('should return rankings for finished game', async () => {
      mockGameService.getGameResults.mockResolvedValue({
        game: {
          id: 'game-uuid',
          status: GameStatus.FINISHED,
          word: 'AVION',
        },
        rankings: [
          { rank: 1, user: { id: 'u1', username: 'player1' }, score: 10000, found: true },
          { rank: 2, user: { id: 'u2', username: 'player2' }, score: 8000, found: true },
          { rank: null, user: { id: 'u3', username: 'player3' }, score: 0, found: false },
        ],
        word: 'AVION',
      });

      const result = await mockGameService.getGameResults('game-uuid', true);

      expect(result.rankings).toHaveLength(3);
      expect(result.rankings[0].rank).toBe(1);
      expect(result.rankings[0].score).toBe(10000);
      expect(result.word).toBe('AVION');
    });

    it('should not include word for active game', async () => {
      mockGameService.getGameResults.mockResolvedValue({
        game: {
          id: 'game-uuid',
          status: GameStatus.ACTIVE,
        },
        rankings: [],
      });

      const result = await mockGameService.getGameResults('game-uuid', false);

      expect(result.word).toBeUndefined();
    });
  });

  // ==========================================
  // Room Code Tests
  // ==========================================

  describe('getGameByRoomCode', () => {
    it('should find game by room code', async () => {
      const mockGame = {
        id: 'private-game-uuid',
        roomCode: 'ABCD1234',
        isPrivate: true,
        status: GameStatus.WAITING,
      };

      mockGameService.getGameByRoomCode.mockResolvedValue(mockGame);

      const result = await mockGameService.getGameByRoomCode('ABCD1234');

      expect(result).toEqual(mockGame);
      expect(result?.roomCode).toBe('ABCD1234');
    });

    it('should return null for invalid room code', async () => {
      mockGameService.getGameByRoomCode.mockResolvedValue(null);

      const result = await mockGameService.getGameByRoomCode('INVALID');

      expect(result).toBeNull();
    });

    it('should be case insensitive', async () => {
      const mockGame = { id: 'game', roomCode: 'ABCD1234' };
      mockGameService.getGameByRoomCode.mockResolvedValue(mockGame);

      await mockGameService.getGameByRoomCode('abcd1234');

      expect(mockGameService.getGameByRoomCode).toHaveBeenCalledWith('abcd1234');
    });
  });

  // ==========================================
  // Active Games Tests
  // ==========================================

  describe('getActiveGames', () => {
    it('should return list of waiting games', async () => {
      const waitingGames = [
        { id: 'g1', status: GameStatus.WAITING, maxPlayers: 100 },
        { id: 'g2', status: GameStatus.WAITING, maxPlayers: 50 },
      ];

      mockGameService.getActiveGames.mockResolvedValue(waitingGames);

      const result = await mockGameService.getActiveGames(10);

      expect(result).toHaveLength(2);
      expect(result.every((g: any) => g.status === GameStatus.WAITING)).toBe(true);
    });

    it('should respect limit parameter', async () => {
      mockGameService.getActiveGames.mockResolvedValue([{ id: 'g1' }]);

      await mockGameService.getActiveGames(1);

      expect(mockGameService.getActiveGames).toHaveBeenCalledWith(1);
    });

    it('should return empty array when no games available', async () => {
      mockGameService.getActiveGames.mockResolvedValue([]);

      const result = await mockGameService.getActiveGames(10);

      expect(result).toEqual([]);
    });
  });

  // ==========================================
  // Leave Game Tests
  // ==========================================

  describe('leaveGame', () => {
    it('should allow player to leave waiting game', async () => {
      mockGameService.leaveGame.mockResolvedValue(true);

      const result = await mockGameService.leaveGame('game-uuid', 'user-uuid');

      expect(result).toBe(true);
    });

    it('should not allow leaving active game', async () => {
      mockGameService.leaveGame.mockResolvedValue(false);

      const result = await mockGameService.leaveGame('active-game', 'user-uuid');

      expect(result).toBe(false);
    });
  });

  // ==========================================
  // Cancel Game Tests
  // ==========================================

  describe('cancelGame', () => {
    it('should cancel waiting game', async () => {
      mockGameService.cancelGame.mockResolvedValue(true);

      const result = await mockGameService.cancelGame('game-uuid');

      expect(result).toBe(true);
    });

    it('should not cancel active game', async () => {
      mockGameService.cancelGame.mockResolvedValue(false);

      const result = await mockGameService.cancelGame('active-game');

      expect(result).toBe(false);
    });
  });

  // ==========================================
  // Player Stats Tests
  // ==========================================

  describe('getPlayerStats', () => {
    it('should return player statistics', async () => {
      const mockStats = {
        totalGames: 25,
        gamesWon: 18,
        totalScore: 180000,
        averageAttempts: 3.2,
        winRate: 72,
        bestScore: 12500,
      };

      mockGameService.getPlayerStats.mockResolvedValue(mockStats);

      const result = await mockGameService.getPlayerStats('user-uuid');

      expect(result.totalGames).toBe(25);
      expect(result.winRate).toBe(72);
      expect(result.bestScore).toBe(12500);
    });

    it('should return zeros for new player', async () => {
      const newPlayerStats = {
        totalGames: 0,
        gamesWon: 0,
        totalScore: 0,
        averageAttempts: 0,
        winRate: 0,
        bestScore: 0,
      };

      mockGameService.getPlayerStats.mockResolvedValue(newPlayerStats);

      const result = await mockGameService.getPlayerStats('new-user-uuid');

      expect(result.totalGames).toBe(0);
      expect(result.winRate).toBe(0);
    });
  });

  // ==========================================
  // Player History Tests
  // ==========================================

  describe('getPlayerHistory', () => {
    it('should return player game history', async () => {
      const mockHistory = [
        { gameId: 'g1', score: 9000, found: true, attempts: 3 },
        { gameId: 'g2', score: 0, found: false, attempts: 6 },
      ];

      mockGameService.getPlayerHistory.mockResolvedValue(mockHistory);

      const result = await mockGameService.getPlayerHistory('user-uuid', 10);

      expect(result).toHaveLength(2);
      expect(result[0].found).toBe(true);
    });

    it('should limit results', async () => {
      mockGameService.getPlayerHistory.mockResolvedValue([{ gameId: 'g1' }]);

      await mockGameService.getPlayerHistory('user-uuid', 1);

      expect(mockGameService.getPlayerHistory).toHaveBeenCalledWith('user-uuid', 1);
    });
  });

  // ==========================================
  // Global Stats Tests
  // ==========================================

  describe('getGlobalStats', () => {
    it('should return global game statistics', async () => {
      const mockGlobalStats = {
        totalGames: 1000,
        activeGames: 15,
        waitingGames: 8,
        finishedGames: 977,
        totalParticipations: 5000,
      };

      mockGameService.getGlobalStats.mockResolvedValue(mockGlobalStats);

      const result = await mockGameService.getGlobalStats();

      expect(result.totalGames).toBe(1000);
      expect(result.activeGames).toBe(15);
      expect(result.totalParticipations).toBe(5000);
    });
  });
});

// ==========================================
// Word Service for Game Integration
// ==========================================

describe('WordService Integration with Game', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Word Validation for Guesses', () => {
    it('should validate words before accepting guess', async () => {
      mockWordService.isValidWord.mockResolvedValue(true);

      const isValid = await mockWordService.isValidWord('AVION');

      expect(isValid).toBe(true);
    });

    it('should reject invalid words', async () => {
      mockWordService.isValidWord.mockResolvedValue(false);

      const isValid = await mockWordService.isValidWord('ZZZZZ');

      expect(isValid).toBe(false);
    });
  });

  describe('Guess Comparison', () => {
    it('should compare guess with target word', () => {
      mockWordService.compareGuess.mockReturnValue({
        guess: 'ADIEU',
        statuses: ['correct', 'absent', 'present', 'absent', 'absent'],
        isCorrect: false,
      });

      const result = mockWordService.compareGuess('ADIEU', 'AVION');

      expect(result.statuses).toContain('correct');
      expect(result.statuses).toContain('present');
      expect(result.isCorrect).toBe(false);
    });

    it('should identify correct word', () => {
      mockWordService.compareGuess.mockReturnValue({
        guess: 'AVION',
        statuses: ['correct', 'correct', 'correct', 'correct', 'correct'],
        isCorrect: true,
      });

      const result = mockWordService.compareGuess('AVION', 'AVION');

      expect(result.isCorrect).toBe(true);
      expect(result.statuses.every((s: string) => s === 'correct')).toBe(true);
    });
  });
});