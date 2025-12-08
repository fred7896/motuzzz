/**
 * Test Fixtures
 * 
 * This file contains mock data and factories for creating test data.
 */

import { User } from '../../src/entities/User.entity';
import { Game, GameMode, GameStatus } from '../../src/entities/Game.entity';
import { GameParticipation } from '../../src/entities/GameParticipation.entity';

// ==========================================
// User Fixtures
// ==========================================

export const mockUsers: Partial<User>[] = [
  {
    id: 'user-1-uuid',
    email: 'player1@test.com',
    username: 'player1',
    passwordHash: '$2b$12$test-hash-1',
    avatarUrl: null,
    eloRating: 1000,
    emailVerified: false,
  },
  {
    id: 'user-2-uuid',
    email: 'player2@test.com',
    username: 'player2',
    passwordHash: '$2b$12$test-hash-2',
    avatarUrl: null,
    eloRating: 1200,
    emailVerified: true,
  },
  {
    id: 'user-3-uuid',
    email: 'player3@test.com',
    username: 'player3',
    passwordHash: '$2b$12$test-hash-3',
    avatarUrl: 'https://avatar.example.com/3.png',
    eloRating: 1500,
    emailVerified: true,
  },
];

/**
 * Create a mock user with custom properties
 */
export function createMockUser(overrides: Partial<User> = {}): Partial<User> {
  const index = Math.floor(Math.random() * 1000);
  return {
    id: `user-${index}-uuid`,
    email: `user${index}@test.com`,
    username: `testuser${index}`,
    passwordHash: '$2b$12$mock-password-hash',
    avatarUrl: null,
    eloRating: 1000,
    emailVerified: false,
    createdAt: new Date(),
    lastLogin: null,
    ...overrides,
  };
}

// ==========================================
// Game Fixtures
// ==========================================

export const mockGames: Partial<Game>[] = [
  {
    id: 'game-1-uuid',
    word: 'AVION',
    gameMode: GameMode.QUICK,
    isPrivate: false,
    roomCode: null,
    maxPlayers: 100,
    status: GameStatus.WAITING,
    startedAt: null,
    endedAt: null,
  },
  {
    id: 'game-2-uuid',
    word: 'MAISON',
    gameMode: GameMode.DAILY,
    isPrivate: false,
    roomCode: null,
    maxPlayers: 100,
    status: GameStatus.ACTIVE,
    startedAt: new Date(),
    endedAt: null,
  },
  {
    id: 'game-3-uuid',
    word: 'JOUER',
    gameMode: GameMode.QUICK,
    isPrivate: true,
    roomCode: 'ABCD1234',
    maxPlayers: 4,
    status: GameStatus.FINISHED,
    startedAt: new Date(Date.now() - 600000),
    endedAt: new Date(),
  },
];

/**
 * Create a mock game with custom properties
 */
export function createMockGame(overrides: Partial<Game> = {}): Partial<Game> {
  const words = ['AVION', 'MAISON', 'JOUER', 'TABLE', 'LIVRE', 'SOLEIL', 'FLEUR'];
  const randomWord = words[Math.floor(Math.random() * words.length)];
  const index = Math.floor(Math.random() * 1000);
  
  return {
    id: `game-${index}-uuid`,
    word: randomWord,
    gameMode: GameMode.QUICK,
    isPrivate: false,
    roomCode: null,
    maxPlayers: 100,
    status: GameStatus.WAITING,
    startedAt: null,
    endedAt: null,
    createdAt: new Date(),
    ...overrides,
  };
}

// ==========================================
// Game Participation Fixtures
// ==========================================

export const mockParticipations: Partial<GameParticipation>[] = [
  {
    id: 'participation-1-uuid',
    gameId: 'game-1-uuid',
    userId: 'user-1-uuid',
    attempts: 0,
    found: false,
    score: 0,
    rank: null,
    guesses: [],
    completionTimeSeconds: null,
    finishedAt: null,
  },
  {
    id: 'participation-2-uuid',
    gameId: 'game-2-uuid',
    userId: 'user-1-uuid',
    attempts: 3,
    found: true,
    score: 8500,
    rank: 1,
    guesses: ['ADIEU', 'MONDE', 'AVION'],
    completionTimeSeconds: 45,
    finishedAt: new Date(),
  },
  {
    id: 'participation-3-uuid',
    gameId: 'game-2-uuid',
    userId: 'user-2-uuid',
    attempts: 5,
    found: true,
    score: 6500,
    rank: 2,
    guesses: ['TERRE', 'MONDE', 'FORTE', 'POSTE', 'AVION'],
    completionTimeSeconds: 120,
    finishedAt: new Date(),
  },
];

/**
 * Create a mock participation with custom properties
 */
export function createMockParticipation(
  overrides: Partial<GameParticipation> = {}
): Partial<GameParticipation> {
  const index = Math.floor(Math.random() * 1000);
  return {
    id: `participation-${index}-uuid`,
    gameId: 'game-1-uuid',
    userId: 'user-1-uuid',
    attempts: 0,
    found: false,
    score: 0,
    rank: null,
    guesses: [],
    completionTimeSeconds: null,
    finishedAt: null,
    joinedAt: new Date(),
    ...overrides,
  };
}

// ==========================================
// Word Fixtures
// ==========================================

export const mockWords = {
  valid5Letters: ['AVION', 'MAISON', 'JOUER', 'TABLE', 'LIVRE', 'CHIEN', 'FLEUR'],
  valid6Letters: ['SOLEIL', 'JARDIN', 'MAISON', 'ORANGE'],
  invalid: ['ABC', 'ABCDEFGHIJK', '12345', 'TEST!', 'MOT AVEC ESPACE'],
  offensive: ['BADWORD'],
};

// ==========================================
// Guess Comparison Fixtures
// ==========================================

export interface GuessTestCase {
  guess: string;
  target: string;
  expectedResult: ('correct' | 'present' | 'absent')[];
  isCorrect: boolean;
  description: string;
}

export const guessTestCases: GuessTestCase[] = [
  {
    guess: 'AVION',
    target: 'AVION',
    expectedResult: ['correct', 'correct', 'correct', 'correct', 'correct'],
    isCorrect: true,
    description: 'Exact match - all letters correct',
  },
  {
    guess: 'ADIEU',
    target: 'AVION',
    expectedResult: ['correct', 'absent', 'present', 'absent', 'absent'],
    isCorrect: false,
    description: 'Partial match with present letters',
  },
  {
    guess: 'ZZZZZ',
    target: 'AVION',
    expectedResult: ['absent', 'absent', 'absent', 'absent', 'absent'],
    isCorrect: false,
    description: 'No matching letters',
  },
  {
    guess: 'AALON',
    target: 'AVION',
    expectedResult: ['correct', 'absent', 'absent', 'correct', 'correct'],
    isCorrect: false,
    description: 'Repeated letters handling - first A is correct, second is absent',
  },
  {
    guess: 'AAXAA',
    target: 'ABCAA',
    expectedResult: ['correct', 'absent', 'absent', 'correct', 'correct'],
    isCorrect: false,
    description: 'Multiple same letters at various positions',
  },
  {
    guess: 'AABAA',
    target: 'BAAAB',
    expectedResult: ['present', 'correct', 'present', 'present', 'present'],
    isCorrect: false,
    description: 'Complex repeated letter scenario',
  },
  {
    guess: 'BELLE',
    target: 'BELLE',
    expectedResult: ['correct', 'correct', 'correct', 'correct', 'correct'],
    isCorrect: true,
    description: 'Word with repeated letters - exact match',
  },
  {
    guess: 'LLLEE',
    target: 'BELLE',
    expectedResult: ['present', 'absent', 'correct', 'absent', 'correct'],
    isCorrect: false,
    description: 'Multiple same letters, some correct some present',
  },
];

// ==========================================
// Score Calculation Fixtures
// ==========================================

export interface ScoreTestCase {
  attempts: number;
  timeSeconds: number;
  wordLength: number;
  expectedMinScore: number;
  expectedMaxScore: number;
  description: string;
}

export const scoreTestCases: ScoreTestCase[] = [
  {
    attempts: 1,
    timeSeconds: 15,
    wordLength: 5,
    expectedMinScore: 10000, // High score for immediate guess
    expectedMaxScore: 14000,
    description: 'Perfect score - first attempt, fast time',
  },
  {
    attempts: 1,
    timeSeconds: 25,
    wordLength: 5,
    expectedMinScore: 10000,
    expectedMaxScore: 13500,
    description: 'First attempt with speed bonus',
  },
  {
    attempts: 3,
    timeSeconds: 60,
    wordLength: 5,
    expectedMinScore: 6000,
    expectedMaxScore: 9500,
    description: 'Average game - 3 attempts, 1 minute',
  },
  {
    attempts: 6,
    timeSeconds: 180,
    wordLength: 5,
    expectedMinScore: 3000,
    expectedMaxScore: 6000,
    description: 'Last attempt, slow time',
  },
  {
    attempts: 2,
    timeSeconds: 45,
    wordLength: 7,
    expectedMinScore: 12000, // 1.5x multiplier for long words
    expectedMaxScore: 17000,
    description: 'Long word bonus (7 letters)',
  },
  {
    attempts: 4,
    timeSeconds: 120,
    wordLength: 5,
    expectedMinScore: 4000,
    expectedMaxScore: 7500,
    description: 'Mid-range game - 4 attempts, 2 minutes',
  },
];

// ==========================================
// API Request/Response Fixtures
// ==========================================

export const authFixtures = {
  validRegistration: {
    email: 'newuser@test.com',
    username: 'newuser123',
    password: 'SecurePassword123',
  },
  invalidEmails: [
    'invalid',
    'invalid@',
    '@invalid.com',
    'invalid.com',
    '',
  ],
  invalidUsernames: [
    'ab', // Too short
    'a'.repeat(21), // Too long
    'user name', // Contains space
    'user@name', // Contains special char
    '',
  ],
  invalidPasswords: [
    'short', // Too short
    'nouppercase123', // No uppercase
    'NOLOWERCASE123', // No lowercase
    'NoNumbers', // No numbers
    '',
  ],
  validLogin: {
    emailOrUsername: 'player1@test.com',
    password: 'TestPassword123',
  },
};

export const gameFixtures = {
  createQuickGame: {
    mode: 'quick' as const,
    isPrivate: false,
    maxPlayers: 100,
  },
  createPrivateGame: {
    mode: 'quick' as const,
    isPrivate: true,
    maxPlayers: 4,
  },
  createDailyGame: {
    mode: 'daily' as const,
    isPrivate: false,
  },
  validGuesses: ['AVION', 'ADIEU', 'MAISON', 'TABLE', 'LIVRE'],
  invalidGuesses: ['XYZ', 'TOOOOLONG', '12345', 'AB CD', ''],
};