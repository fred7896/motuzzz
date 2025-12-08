/**
 * End-to-End Test: Complete Game Flow
 * 
 * This test simulates a complete multiplayer Wordle game scenario:
 * 1. User registration/login
 * 2. Game creation
 * 3. Multiple players joining
 * 4. Game start
 * 5. Players submitting guesses
 * 6. Game completion and ranking
 * 
 * Note: This is a simulated E2E test using mocks.
 * For real E2E tests, you would need a test database and running server.
 */

import { GameMode, GameStatus } from '../../src/entities/Game.entity';

// ==========================================
// Mock Setup for E2E Simulation
// ==========================================

interface MockUser {
  id: string;
  email: string;
  username: string;
  accessToken: string;
  refreshToken: string;
}

interface MockGame {
  id: string;
  word: string;
  status: GameStatus;
  gameMode: GameMode;
  isPrivate: boolean;
  roomCode: string | null;
  maxPlayers: number;
  startedAt: Date | null;
  participations: MockParticipation[];
}

interface MockParticipation {
  id: string;
  userId: string;
  gameId: string;
  attempts: number;
  guesses: string[];
  found: boolean;
  score: number;
  rank: number | null;
  completionTimeSeconds: number | null;
}

// Simulate database state
const mockDatabase = {
  users: new Map<string, MockUser>(),
  games: new Map<string, MockGame>(),
  participations: new Map<string, MockParticipation>(),
};

// Score calculation function
function calculateScore(attempts: number, timeSeconds: number, wordLength: number): number {
  const BASE_SCORE = 10000;
  const TIME_PENALTY = 10;
  const ATTEMPT_PENALTY = 500;
  
  let score = BASE_SCORE;
  score -= timeSeconds * TIME_PENALTY;
  score -= attempts * ATTEMPT_PENALTY;
  
  // Speed bonuses
  if (timeSeconds < 30) score += 1000;
  else if (timeSeconds < 60) score += 500;
  else if (timeSeconds < 90) score += 250;
  
  // Efficiency bonuses
  if (attempts === 1) score += 2000;
  else if (attempts === 2) score += 1000;
  else if (attempts === 3) score += 500;
  
  // Long word multiplier
  if (wordLength >= 7) score *= 1.5;
  
  return Math.max(0, Math.round(score));
}

// Guess comparison function
function compareGuess(guess: string, target: string): {
  statuses: ('correct' | 'present' | 'absent')[];
  isCorrect: boolean;
} {
  const normalizedGuess = guess.toUpperCase();
  const normalizedTarget = target.toUpperCase();
  const statuses: ('correct' | 'present' | 'absent')[] = [];
  const targetUsed: boolean[] = new Array(normalizedTarget.length).fill(false);
  
  // First pass: correct letters
  for (let i = 0; i < normalizedGuess.length; i++) {
    if (normalizedGuess[i] === normalizedTarget[i]) {
      statuses[i] = 'correct';
      targetUsed[i] = true;
    } else {
      statuses[i] = 'absent';
    }
  }
  
  // Second pass: present letters
  for (let i = 0; i < normalizedGuess.length; i++) {
    if (statuses[i] === 'correct') continue;
    
    const targetIndex = normalizedTarget.split('').findIndex(
      (char, idx) => char === normalizedGuess[i] && !targetUsed[idx]
    );
    
    if (targetIndex !== -1) {
      statuses[i] = 'present';
      targetUsed[targetIndex] = true;
    }
  }
  
  return {
    statuses,
    isCorrect: normalizedGuess === normalizedTarget,
  };
}

// ==========================================
// Simulated Service Functions
// ==========================================

function simulateRegister(email: string, username: string): MockUser {
  const user: MockUser = {
    id: `user-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    email,
    username,
    accessToken: `access-token-${username}`,
    refreshToken: `refresh-token-${username}`,
  };
  mockDatabase.users.set(user.id, user);
  return user;
}

function simulateCreateGame(mode: string, isPrivate: boolean, word: string): MockGame {
  const game: MockGame = {
    id: `game-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    word: word.toUpperCase(),
    status: GameStatus.WAITING,
    gameMode: mode === 'daily' ? GameMode.DAILY : GameMode.QUICK,
    isPrivate: isPrivate,
    roomCode: isPrivate ? generateRoomCode() : null,
    maxPlayers: 100,
    startedAt: null,
    participations: [],
  };
  mockDatabase.games.set(game.id, game);
  return game;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function simulateJoinGame(gameId: string, userId: string): MockParticipation {
  const game = mockDatabase.games.get(gameId);
  if (!game) throw new Error('Game not found');
  if (game.status !== GameStatus.WAITING) throw new Error('Game already started');
  
  const participation: MockParticipation = {
    id: `part-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    userId,
    gameId,
    attempts: 0,
    guesses: [],
    found: false,
    score: 0,
    rank: null,
    completionTimeSeconds: null,
  };
  
  game.participations.push(participation);
  mockDatabase.participations.set(participation.id, participation);
  return participation;
}

function simulateStartGame(gameId: string): MockGame {
  const game = mockDatabase.games.get(gameId);
  if (!game) throw new Error('Game not found');
  if (game.participations.length === 0) throw new Error('No players');
  
  game.status = GameStatus.ACTIVE;
  game.startedAt = new Date();
  return game;
}

function simulateGuess(
  gameId: string,
  userId: string,
  guess: string,
  currentTime: Date
): {
  valid: boolean;
  result?: ('correct' | 'present' | 'absent')[];
  found?: boolean;
  score?: number;
  message?: string;
} {
  const game = mockDatabase.games.get(gameId);
  if (!game) return { valid: false, message: 'Game not found' };
  if (game.status !== GameStatus.ACTIVE) return { valid: false, message: 'Game not active' };
  
  const participation = game.participations.find(p => p.userId === userId);
  if (!participation) return { valid: false, message: 'Not in game' };
  if (participation.found) return { valid: false, message: 'Already found' };
  if (participation.attempts >= 6) return { valid: false, message: 'Max attempts reached' };
  
  const comparison = compareGuess(guess, game.word);
  
  participation.attempts++;
  participation.guesses.push(guess.toUpperCase());
  
  if (comparison.isCorrect) {
    participation.found = true;
    const timeSeconds = Math.floor((currentTime.getTime() - game.startedAt!.getTime()) / 1000);
    participation.completionTimeSeconds = timeSeconds;
    participation.score = calculateScore(participation.attempts, timeSeconds, game.word.length);
    
    return {
      valid: true,
      result: comparison.statuses,
      found: true,
      score: participation.score,
    };
  }
  
  return {
    valid: true,
    result: comparison.statuses,
    found: false,
  };
}

function simulateEndGame(gameId: string): void {
  const game = mockDatabase.games.get(gameId);
  if (!game) return;
  
  game.status = GameStatus.FINISHED;
  
  // Calculate rankings
  const winners = game.participations
    .filter(p => p.found)
    .sort((a, b) => b.score - a.score);
  
  winners.forEach((p, index) => {
    p.rank = index + 1;
  });
}

// ==========================================
// E2E Tests
// ==========================================

describe('E2E: Complete Game Flow', () => {
  beforeEach(() => {
    // Clear mock database
    mockDatabase.users.clear();
    mockDatabase.games.clear();
    mockDatabase.participations.clear();
  });

  describe('Full Multiplayer Game Scenario', () => {
    it('should complete a full 3-player game', async () => {
      // ==========================================
      // Step 1: Register 3 players
      // ==========================================
      const player1 = simulateRegister('player1@test.com', 'player1');
      const player2 = simulateRegister('player2@test.com', 'player2');
      const player3 = simulateRegister('player3@test.com', 'player3');

      expect(player1.accessToken).toBeDefined();
      expect(player2.accessToken).toBeDefined();
      expect(player3.accessToken).toBeDefined();

      // ==========================================
      // Step 2: Player 1 creates a game
      // ==========================================
      const targetWord = 'AVION';
      const game = simulateCreateGame('quick', false, targetWord);

      expect(game.id).toBeDefined();
      expect(game.word).toBe('AVION');
      expect(game.status).toBe(GameStatus.WAITING);

      // ==========================================
      // Step 3: All players join the game
      // ==========================================
      const part1 = simulateJoinGame(game.id, player1.id);
      const part2 = simulateJoinGame(game.id, player2.id);
      const part3 = simulateJoinGame(game.id, player3.id);

      expect(game.participations).toHaveLength(3);
      expect(part1.attempts).toBe(0);
      expect(part2.guesses).toEqual([]);
      expect(part3.found).toBe(false);

      // ==========================================
      // Step 4: Start the game
      // ==========================================
      const startedGame = simulateStartGame(game.id);

      expect(startedGame.status).toBe(GameStatus.ACTIVE);
      expect(startedGame.startedAt).toBeInstanceOf(Date);

      const gameStartTime = game.startedAt!;

      // ==========================================
      // Step 5: Players submit guesses
      // ==========================================

      // Player 1: Finds in 2 attempts (20 seconds)
      const time1_1 = new Date(gameStartTime.getTime() + 10000); // 10s
      const result1_1 = simulateGuess(game.id, player1.id, 'ADIEU', time1_1);
      expect(result1_1.valid).toBe(true);
      expect(result1_1.found).toBe(false);
      expect(result1_1.result).toContain('correct'); // A matches

      const time1_2 = new Date(gameStartTime.getTime() + 20000); // 20s
      const result1_2 = simulateGuess(game.id, player1.id, 'AVION', time1_2);
      expect(result1_2.valid).toBe(true);
      expect(result1_2.found).toBe(true);
      expect(result1_2.score).toBeGreaterThan(0);

      // Player 2: Finds in 4 attempts (60 seconds)
      const time2_1 = new Date(gameStartTime.getTime() + 15000);
      simulateGuess(game.id, player2.id, 'TABLE', time2_1);
      
      const time2_2 = new Date(gameStartTime.getTime() + 30000);
      simulateGuess(game.id, player2.id, 'MAISON', time2_2);
      
      const time2_3 = new Date(gameStartTime.getTime() + 45000);
      simulateGuess(game.id, player2.id, 'LIVRE', time2_3);
      
      const time2_4 = new Date(gameStartTime.getTime() + 60000);
      const result2_4 = simulateGuess(game.id, player2.id, 'AVION', time2_4);
      expect(result2_4.found).toBe(true);

      // Player 3: Doesn't find the word (uses all 6 attempts)
      const guesses3 = ['ZZZZZ', 'XXXXX', 'YYYYY', 'WWWWW', 'QQQQQ', 'KKKKK'];
      guesses3.forEach((guess, i) => {
        const time = new Date(gameStartTime.getTime() + (10000 * (i + 1)));
        const result = simulateGuess(game.id, player3.id, guess, time);
        expect(result.valid).toBe(true);
        expect(result.found).toBe(false);
      });

      // Verify player 3 has reached max attempts
      const result3_7 = simulateGuess(
        game.id, 
        player3.id, 
        'AVION', 
        new Date(gameStartTime.getTime() + 70000)
      );
      expect(result3_7.valid).toBe(false);
      expect(result3_7.message).toContain('Max attempts');

      // ==========================================
      // Step 6: End game and calculate rankings
      // ==========================================
      simulateEndGame(game.id);

      expect(game.status).toBe(GameStatus.FINISHED);

      // Verify rankings
      const updatedGame = mockDatabase.games.get(game.id)!;
      const rankings = updatedGame.participations.sort((a, b) => {
        if (a.rank === null && b.rank === null) return 0;
        if (a.rank === null) return 1;
        if (b.rank === null) return -1;
        return a.rank - b.rank;
      });

      // Player 1 should be first (found faster)
      expect(rankings[0].userId).toBe(player1.id);
      expect(rankings[0].rank).toBe(1);
      expect(rankings[0].score).toBeGreaterThan(rankings[1].score);

      // Player 2 should be second
      expect(rankings[1].userId).toBe(player2.id);
      expect(rankings[1].rank).toBe(2);

      // Player 3 should be unranked (didn't find)
      const player3Result = rankings.find(r => r.userId === player3.id);
      expect(player3Result?.rank).toBeNull();
      expect(player3Result?.found).toBe(false);
    });

    it('should handle late joiner scenario correctly', () => {
      // Create and start game
      const game = simulateCreateGame('quick', false, 'TABLE');
      const player1 = simulateRegister('early@test.com', 'earlyplayer');
      
      simulateJoinGame(game.id, player1.id);
      simulateStartGame(game.id);
      
      // Try to join after start
      const latePlayer = simulateRegister('late@test.com', 'lateplayer');
      
      expect(() => {
        simulateJoinGame(game.id, latePlayer.id);
      }).toThrow('Game already started');
    });

    it('should track all guesses in order', () => {
      const game = simulateCreateGame('quick', false, 'CRANE');
      const player = simulateRegister('test@test.com', 'testplayer');
      
      simulateJoinGame(game.id, player.id);
      simulateStartGame(game.id);
      
      const guesses = ['ADIEU', 'STARE', 'BLOND', 'CRANE'];
      const startTime = game.startedAt!;
      
      guesses.forEach((guess, i) => {
        const time = new Date(startTime.getTime() + (i + 1) * 10000);
        simulateGuess(game.id, player.id, guess, time);
      });
      
      const participation = game.participations[0];
      expect(participation.guesses).toEqual(['ADIEU', 'STARE', 'BLOND', 'CRANE']);
      expect(participation.attempts).toBe(4);
    });
  });

  describe('Private Game Flow', () => {
    it('should create and use room code for private game', () => {
      const game = simulateCreateGame('quick', true, 'SECRET');
      
      expect(game.isPrivate).toBe(true);
      expect(game.roomCode).toBeDefined();
      expect(game.roomCode).toHaveLength(8);
      expect(game.roomCode).toMatch(/^[A-Z0-9]+$/);
    });
  });

  describe('Daily Challenge Flow', () => {
    it('should create daily game mode', () => {
      const game = simulateCreateGame('daily', false, 'DAILY');
      
      expect(game.gameMode).toBe(GameMode.DAILY);
    });
  });

  describe('Score Calculation in Game Context', () => {
    it('should award higher score for faster completion', () => {
      const game = simulateCreateGame('quick', false, 'SPEED');
      const fastPlayer = simulateRegister('fast@test.com', 'fastplayer');
      const slowPlayer = simulateRegister('slow@test.com', 'slowplayer');
      
      simulateJoinGame(game.id, fastPlayer.id);
      simulateJoinGame(game.id, slowPlayer.id);
      simulateStartGame(game.id);
      
      const startTime = game.startedAt!;
      
      // Fast player: 2 attempts, 15 seconds
      simulateGuess(game.id, fastPlayer.id, 'ADIEU', new Date(startTime.getTime() + 5000));
      const fastResult = simulateGuess(game.id, fastPlayer.id, 'SPEED', new Date(startTime.getTime() + 15000));
      
      // Slow player: 2 attempts, 90 seconds
      simulateGuess(game.id, slowPlayer.id, 'ADIEU', new Date(startTime.getTime() + 45000));
      const slowResult = simulateGuess(game.id, slowPlayer.id, 'SPEED', new Date(startTime.getTime() + 90000));
      
      expect(fastResult.score).toBeGreaterThan(slowResult.score!);
    });

    it('should award higher score for fewer attempts', () => {
      const game = simulateCreateGame('quick', false, 'FEWER');
      const efficientPlayer = simulateRegister('efficient@test.com', 'efficient');
      const strugglingPlayer = simulateRegister('struggle@test.com', 'struggler');
      
      simulateJoinGame(game.id, efficientPlayer.id);
      simulateJoinGame(game.id, strugglingPlayer.id);
      simulateStartGame(game.id);
      
      const startTime = game.startedAt!;
      const sameTime = new Date(startTime.getTime() + 60000);
      
      // Efficient: 1 attempt
      const efficientResult = simulateGuess(game.id, efficientPlayer.id, 'FEWER', sameTime);
      
      // Struggling: 5 attempts
      for (let i = 0; i < 4; i++) {
        simulateGuess(game.id, strugglingPlayer.id, 'WRONG', new Date(startTime.getTime() + i * 10000));
      }
      const strugglingResult = simulateGuess(game.id, strugglingPlayer.id, 'FEWER', sameTime);
      
      expect(efficientResult.score).toBeGreaterThan(strugglingResult.score!);
    });
  });

  describe('Edge Cases', () => {
    it('should handle game with single player', () => {
      const game = simulateCreateGame('quick', false, 'ALONE');
      const player = simulateRegister('solo@test.com', 'soloplayer');
      
      simulateJoinGame(game.id, player.id);
      simulateStartGame(game.id);
      
      const startTime = game.startedAt!;
      const result = simulateGuess(
        game.id, 
        player.id, 
        'ALONE', 
        new Date(startTime.getTime() + 30000)
      );
      
      expect(result.found).toBe(true);
      
      simulateEndGame(game.id);
      
      const finalGame = mockDatabase.games.get(game.id)!;
      expect(finalGame.participations[0].rank).toBe(1);
    });

    it('should handle all players failing', () => {
      const game = simulateCreateGame('quick', false, 'TOUGH');
      const player1 = simulateRegister('fail1@test.com', 'fail1');
      const player2 = simulateRegister('fail2@test.com', 'fail2');
      
      simulateJoinGame(game.id, player1.id);
      simulateJoinGame(game.id, player2.id);
      simulateStartGame(game.id);
      
      const startTime = game.startedAt!;
      
      // Both players use all 6 attempts without finding
      for (let i = 0; i < 6; i++) {
        simulateGuess(game.id, player1.id, 'WRONG', new Date(startTime.getTime() + i * 5000));
        simulateGuess(game.id, player2.id, 'XXXXX', new Date(startTime.getTime() + i * 5000));
      }
      
      simulateEndGame(game.id);
      
      const finalGame = mockDatabase.games.get(game.id)!;
      expect(finalGame.participations.every(p => p.rank === null)).toBe(true);
      expect(finalGame.participations.every(p => !p.found)).toBe(true);
    });

    it('should handle tie scores correctly', () => {
      const game = simulateCreateGame('quick', false, 'TWINS');
      const player1 = simulateRegister('twin1@test.com', 'twin1');
      const player2 = simulateRegister('twin2@test.com', 'twin2');
      
      simulateJoinGame(game.id, player1.id);
      simulateJoinGame(game.id, player2.id);
      simulateStartGame(game.id);
      
      const startTime = game.startedAt!;
      const sameExactTime = new Date(startTime.getTime() + 30000);
      
      // Both find at exact same time with same attempts
      const result1 = simulateGuess(game.id, player1.id, 'TWINS', sameExactTime);
      const result2 = simulateGuess(game.id, player2.id, 'TWINS', sameExactTime);
      
      expect(result1.score).toBe(result2.score);
      
      simulateEndGame(game.id);
      
      // Both should have ranks (order might vary)
      const finalGame = mockDatabase.games.get(game.id)!;
      const ranks = finalGame.participations.map(p => p.rank).filter(r => r !== null);
      expect(ranks).toHaveLength(2);
    });
  });

  describe('Game State Transitions', () => {
    it('should follow correct state flow: WAITING -> ACTIVE -> FINISHED', () => {
      const game = simulateCreateGame('quick', false, 'STATE');
      
      expect(game.status).toBe(GameStatus.WAITING);
      
      const player = simulateRegister('state@test.com', 'stateplayer');
      simulateJoinGame(game.id, player.id);
      
      simulateStartGame(game.id);
      expect(game.status).toBe(GameStatus.ACTIVE);
      
      const result = simulateGuess(
        game.id, 
        player.id, 
        'STATE', 
        new Date(game.startedAt!.getTime() + 10000)
      );
      expect(result.found).toBe(true);
      
      simulateEndGame(game.id);
      expect(game.status).toBe(GameStatus.FINISHED);
    });
  });
});