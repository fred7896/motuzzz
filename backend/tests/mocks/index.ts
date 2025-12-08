/**
 * Test Mocks
 * 
 * This file provides mock implementations of services, repositories,
 * and other dependencies for unit testing.
 */

import { Repository, ObjectLiteral } from 'typeorm';

// ==========================================
// TypeORM Repository Mock Factory
// ==========================================

export interface MockRepository<T extends ObjectLiteral = ObjectLiteral> extends Partial<Repository<T>> {
  findOne: jest.Mock;
  find: jest.Mock;
  save: jest.Mock;
  create: jest.Mock;
  update: jest.Mock;
  delete: jest.Mock;
  count: jest.Mock;
  createQueryBuilder: jest.Mock;
}

/**
 * Creates a mock TypeORM repository
 */
export function createMockRepository<T extends ObjectLiteral = ObjectLiteral>(): MockRepository<T> {
  const mockQueryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    leftJoin: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(null),
    getMany: jest.fn().mockResolvedValue([]),
    getRawOne: jest.fn().mockResolvedValue(null),
    getRawMany: jest.fn().mockResolvedValue([]),
    getCount: jest.fn().mockResolvedValue(0),
    groupBy: jest.fn().mockReturnThis(),
    having: jest.fn().mockReturnThis(),
  };

  return {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    save: jest.fn().mockImplementation((entity) => Promise.resolve({ id: 'mock-id', ...entity })),
    create: jest.fn().mockImplementation((dto) => dto),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    count: jest.fn().mockResolvedValue(0),
    createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
  };
}

// ==========================================
// App Data Source Mock
// ==========================================

export const mockAppDataSource = {
  isInitialized: true,
  initialize: jest.fn().mockResolvedValue(true),
  destroy: jest.fn().mockResolvedValue(undefined),
  getRepository: jest.fn().mockImplementation(() => createMockRepository()),
};

// ==========================================
// Express Request/Response Mocks
// ==========================================

export interface MockRequest {
  body: any;
  params: any;
  query: any;
  headers: any;
  user?: any;
}

export interface MockResponse {
  status: jest.Mock;
  json: jest.Mock;
  send: jest.Mock;
  cookie: jest.Mock;
  clearCookie: jest.Mock;
}

/**
 * Creates a mock Express request
 */
export function createMockRequest(overrides: Partial<MockRequest> = {}): MockRequest {
  return {
    body: {},
    params: {},
    query: {},
    headers: {},
    ...overrides,
  };
}

/**
 * Creates a mock Express response
 */
export function createMockResponse(): MockResponse {
  const res: MockResponse = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    cookie: jest.fn().mockReturnThis(),
    clearCookie: jest.fn().mockReturnThis(),
  };
  return res;
}

// ==========================================
// JWT Mocks
// ==========================================

export const mockJwt = {
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn().mockReturnValue({ userId: 'mock-user-id' }),
};

// ==========================================
// Bcrypt Mocks
// ==========================================

export const mockBcrypt = {
  hash: jest.fn().mockResolvedValue('$2b$12$mocked-hash'),
  compare: jest.fn().mockResolvedValue(true),
};

// ==========================================
// Cache Service Mock
// ==========================================

export const mockCacheService = {
  setActiveGame: jest.fn().mockResolvedValue(undefined),
  getActiveGame: jest.fn().mockResolvedValue(null),
  deleteActiveGame: jest.fn().mockResolvedValue(undefined),
  updateActiveGameField: jest.fn().mockResolvedValue(undefined),
  setUserSession: jest.fn().mockResolvedValue(undefined),
  getUserSession: jest.fn().mockResolvedValue(null),
  deleteUserSession: jest.fn().mockResolvedValue(undefined),
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(undefined),
  del: jest.fn().mockResolvedValue(undefined),
};

// ==========================================
// Word Service Mock
// ==========================================

export const mockWordService = {
  getDailyWord: jest.fn().mockResolvedValue({
    id: 'daily-word-uuid',
    word: 'AVION',
    date: '2024-01-15',
    difficulty: 'MEDIUM',
    playCount: 0,
    successRate: null,
  }),
  isValidWord: jest.fn().mockResolvedValue(true),
  getRandomWord: jest.fn().mockResolvedValue({
    id: 'random-word-uuid',
    word: 'TABLE',
    length: 5,
    difficulty: 5,
    isValidSolution: true,
    isValidGuess: true,
    isOffensive: false,
  }),
  compareGuess: jest.fn().mockImplementation((guess: string, target: string) => {
    const normalizedGuess = guess.toUpperCase();
    const normalizedTarget = target.toUpperCase();
    const isCorrect = normalizedGuess === normalizedTarget;
    
    const statuses: ('correct' | 'present' | 'absent')[] = [];
    const targetArr = normalizedTarget.split('');
    const targetUsed: boolean[] = new Array(targetArr.length).fill(false);
    
    // First pass: mark correct letters
    for (let i = 0; i < normalizedGuess.length; i++) {
      if (normalizedGuess[i] === targetArr[i]) {
        statuses[i] = 'correct';
        targetUsed[i] = true;
      } else {
        statuses[i] = 'absent';
      }
    }
    
    // Second pass: mark present letters
    for (let i = 0; i < normalizedGuess.length; i++) {
      if (statuses[i] === 'correct') continue;
      
      const targetIndex = targetArr.findIndex(
        (char, idx) => char === normalizedGuess[i] && !targetUsed[idx]
      );
      
      if (targetIndex !== -1) {
        statuses[i] = 'present';
        targetUsed[targetIndex] = true;
      }
    }
    
    return {
      guess: normalizedGuess,
      statuses,
      isCorrect,
    };
  }),
  updateDailyWordStats: jest.fn().mockResolvedValue(undefined),
  getDailyWordStats: jest.fn().mockResolvedValue(null),
  searchWords: jest.fn().mockResolvedValue([]),
  getWordCounts: jest.fn().mockResolvedValue({
    total: 10000,
    validSolutions: 2000,
    validGuesses: 10000,
    byLength: { 5: 5000, 6: 3000, 7: 2000 },
  }),
  findWord: jest.fn().mockResolvedValue(null),
  setWordOffensive: jest.fn().mockResolvedValue(undefined),
  setWordAsSolution: jest.fn().mockResolvedValue(undefined),
};

// ==========================================
// Auth Service Mock
// ==========================================

export const mockAuthService = {
  register: jest.fn().mockImplementation((email: string, username: string, _password: string) => {
    return Promise.resolve({
      user: {
        id: 'new-user-uuid',
        email,
        username,
        avatarUrl: null,
        eloRating: 1000,
        emailVerified: false,
        createdAt: new Date(),
      },
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    });
  }),
  login: jest.fn().mockImplementation((emailOrUsername: string, _password: string) => {
    return Promise.resolve({
      user: {
        id: 'existing-user-uuid',
        email: emailOrUsername.includes('@') ? emailOrUsername : `${emailOrUsername}@test.com`,
        username: emailOrUsername.includes('@') ? 'existinguser' : emailOrUsername,
        avatarUrl: null,
        eloRating: 1000,
        emailVerified: true,
        lastLogin: new Date(),
      },
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    });
  }),
  refreshAccessToken: jest.fn().mockResolvedValue({
    accessToken: 'new-mock-access-token',
    refreshToken: 'new-mock-refresh-token',
  }),
  logout: jest.fn().mockResolvedValue(undefined),
};

// ==========================================
// Game Service Mock
// ==========================================

export const mockGameService = {
  createGame: jest.fn().mockImplementation((options: any) => {
    return Promise.resolve({
      id: 'new-game-uuid',
      word: 'AVION',
      gameMode: options.mode?.toUpperCase() || 'QUICK',
      isPrivate: options.isPrivate || false,
      roomCode: options.isPrivate ? 'ABCD1234' : null,
      maxPlayers: options.maxPlayers || 100,
      status: 'waiting',
      startedAt: null,
      endedAt: null,
      createdAt: new Date(),
    });
  }),
  joinGame: jest.fn().mockImplementation((gameId: string, userId: string) => {
    return Promise.resolve({
      id: 'participation-uuid',
      gameId,
      userId,
      attempts: 0,
      found: false,
      score: 0,
      rank: null,
      guesses: [],
      completionTimeSeconds: null,
      finishedAt: null,
      joinedAt: new Date(),
    });
  }),
  startGame: jest.fn().mockImplementation((gameId: string) => {
    return Promise.resolve({
      id: gameId,
      status: 'active',
      startedAt: new Date(),
    });
  }),
  submitGuess: jest.fn().mockResolvedValue({
    valid: true,
    result: ['correct', 'absent', 'present', 'absent', 'correct'],
    found: false,
    attemptsRemaining: 5,
  }),
  getGameResults: jest.fn().mockResolvedValue({
    game: null,
    rankings: [],
  }),
  getParticipation: jest.fn().mockResolvedValue(null),
  getPlayerGuessHistory: jest.fn().mockResolvedValue([]),
  getGameByRoomCode: jest.fn().mockResolvedValue(null),
  getActiveGames: jest.fn().mockResolvedValue([]),
  getGameById: jest.fn().mockResolvedValue(null),
  getGameWithParticipants: jest.fn().mockResolvedValue(null),
  getPlayersCount: jest.fn().mockResolvedValue(0),
  leaveGame: jest.fn().mockResolvedValue(true),
  cancelGame: jest.fn().mockResolvedValue(true),
  forceEndGame: jest.fn().mockResolvedValue(undefined),
  getGlobalStats: jest.fn().mockResolvedValue({
    totalGames: 100,
    activeGames: 10,
    waitingGames: 5,
    finishedGames: 85,
    totalParticipations: 500,
  }),
  getPlayerHistory: jest.fn().mockResolvedValue([]),
  getPlayerStats: jest.fn().mockResolvedValue({
    totalGames: 10,
    gamesWon: 7,
    totalScore: 75000,
    averageAttempts: 3.5,
    winRate: 70,
    bestScore: 12000,
  }),
};

// ==========================================
// Socket Mock
// ==========================================

export const mockSocket = {
  id: 'mock-socket-id',
  join: jest.fn(),
  leave: jest.fn(),
  emit: jest.fn(),
  on: jest.fn(),
  to: jest.fn().mockReturnThis(),
  broadcast: {
    to: jest.fn().mockReturnThis(),
    emit: jest.fn(),
  },
  handshake: {
    auth: { token: 'mock-token' },
    query: {},
  },
  data: {},
};

export const mockIo = {
  to: jest.fn().mockReturnThis(),
  emit: jest.fn(),
  in: jest.fn().mockReturnThis(),
  of: jest.fn().mockReturnThis(),
};