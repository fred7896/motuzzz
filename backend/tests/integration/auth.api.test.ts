/**
 * Auth API Integration Tests
 * 
 * Tests the /api/auth/* endpoints using Supertest.
 * These tests verify the full request/response cycle.
 */

import request from 'supertest';
import express from 'express';
import { authFixtures } from '../fixtures';

// ==========================================
// Mock Setup
// ==========================================

const mockAuthService = {
  register: jest.fn(),
  login: jest.fn(),
  refreshAccessToken: jest.fn(),
  logout: jest.fn(),
};

const mockUser = {
  id: 'test-user-uuid',
  email: 'test@example.com',
  username: 'testuser',
  passwordHash: '$2b$12$hash',
  avatarUrl: null,
  eloRating: 1000,
  emailVerified: false,
  createdAt: new Date(),
  lastLogin: null,
};

// Mock the database and auth service
jest.mock('../../src/config/database', () => ({
  AppDataSource: {
    isInitialized: true,
    getRepository: jest.fn().mockReturnValue({
      findOne: jest.fn(),
    }),
  },
}));

jest.mock('../../src/services/auth.service', () => ({
  default: mockAuthService,
  __esModule: true,
}));

jest.mock('jsonwebtoken', () => ({
  verify: jest.fn().mockReturnValue({ userId: 'test-user-uuid' }),
  sign: jest.fn().mockReturnValue('mock-token'),
}));

// Create test app
const createTestApp = () => {
  const app = express();
  app.use(express.json());
  
  // Import routes after mocking
  const authRoutes = require('../../src/routes/auth.routes').default;
  app.use('/api/auth', authRoutes);
  
  // Error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.status(err.status || 500).json({ error: err.message });
  });
  
  return app;
};

let app: express.Application;

beforeAll(() => {
  app = createTestApp();
});

beforeEach(() => {
  jest.clearAllMocks();
});

// ==========================================
// Registration Tests
// ==========================================

describe('POST /api/auth/register', () => {
  const validRegistration = authFixtures.validRegistration;

  it('should successfully register a new user', async () => {
    mockAuthService.register.mockResolvedValue({
      user: mockUser,
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send(validRegistration)
      .expect(201);

    expect(response.body).toHaveProperty('user');
    expect(response.body).toHaveProperty('accessToken');
    expect(response.body).toHaveProperty('refreshToken');
    expect(response.body.user).not.toHaveProperty('passwordHash');
    expect(mockAuthService.register).toHaveBeenCalledWith(
      validRegistration.email,
      validRegistration.username,
      validRegistration.password
    );
  });

  it('should return 400 for invalid email format', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        ...validRegistration,
        email: 'invalid-email',
      })
      .expect(400);

    expect(response.body).toHaveProperty('error');
    expect(response.body.error).toContain('email');
  });

  it('should return 400 for invalid username format', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        ...validRegistration,
        username: 'ab', // Too short
      })
      .expect(400);

    expect(response.body).toHaveProperty('error');
  });

  it('should return 400 for weak password', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({
        ...validRegistration,
        password: 'weak',
      })
      .expect(400);

    expect(response.body).toHaveProperty('errors');
  });

  it('should return 409 for duplicate email', async () => {
    mockAuthService.register.mockRejectedValue(
      new Error('Email or username already exists')
    );

    const response = await request(app)
      .post('/api/auth/register')
      .send(validRegistration)
      .expect(409);

    expect(response.body.error).toBe('Email or username already exists');
  });

  it('should return 409 for duplicate username', async () => {
    mockAuthService.register.mockRejectedValue(
      new Error('Email or username already exists')
    );

    const response = await request(app)
      .post('/api/auth/register')
      .send(validRegistration)
      .expect(409);

    expect(response.body.error).toBe('Email or username already exists');
  });

  it('should handle missing fields', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({})
      .expect(400);

    expect(response.body).toHaveProperty('error');
  });

  it('should sanitize response and not include passwordHash', async () => {
    mockAuthService.register.mockResolvedValue({
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
    });

    const response = await request(app)
      .post('/api/auth/register')
      .send(validRegistration)
      .expect(201);

    expect(response.body.user).not.toHaveProperty('passwordHash');
  });
});

// ==========================================
// Login Tests
// ==========================================

describe('POST /api/auth/login', () => {
  it('should successfully login with valid credentials', async () => {
    mockAuthService.login.mockResolvedValue({
      user: mockUser,
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'test@example.com',
        password: 'ValidPassword123',
      })
      .expect(200);

    expect(response.body).toHaveProperty('user');
    expect(response.body).toHaveProperty('accessToken');
    expect(response.body).toHaveProperty('refreshToken');
  });

  it('should login with username instead of email', async () => {
    mockAuthService.login.mockResolvedValue({
      user: mockUser,
      accessToken: 'mock-access-token',
      refreshToken: 'mock-refresh-token',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'testuser',
        password: 'ValidPassword123',
      })
      .expect(200);

    expect(mockAuthService.login).toHaveBeenCalledWith(
      'testuser',
      'ValidPassword123'
    );
  });

  it('should return 400 for missing credentials', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({})
      .expect(400);

    expect(response.body.error).toContain('required');
  });

  it('should return 400 for missing password', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ emailOrUsername: 'test@example.com' })
      .expect(400);

    expect(response.body.error).toContain('required');
  });

  it('should return 401 for invalid credentials', async () => {
    mockAuthService.login.mockRejectedValue(new Error('Invalid credentials'));

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'test@example.com',
        password: 'WrongPassword123',
      })
      .expect(401);

    expect(response.body.error).toContain('Invalid');
  });

  it('should not include passwordHash in response', async () => {
    mockAuthService.login.mockResolvedValue({
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'test@example.com',
        password: 'ValidPassword123',
      })
      .expect(200);

    expect(response.body.user).not.toHaveProperty('passwordHash');
  });
});

// ==========================================
// Refresh Token Tests
// ==========================================

describe('POST /api/auth/refresh', () => {
  it('should successfully refresh tokens', async () => {
    mockAuthService.refreshAccessToken.mockResolvedValue({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
    });

    const response = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'valid-refresh-token' })
      .expect(200);

    expect(response.body).toHaveProperty('accessToken');
    expect(response.body).toHaveProperty('refreshToken');
    expect(response.body.accessToken).toBe('new-access-token');
    expect(response.body.refreshToken).toBe('new-refresh-token');
  });

  it('should return 400 for missing refresh token', async () => {
    const response = await request(app)
      .post('/api/auth/refresh')
      .send({})
      .expect(400);

    expect(response.body.error).toContain('Refresh token is required');
  });

  it('should return 401 for invalid refresh token', async () => {
    mockAuthService.refreshAccessToken.mockRejectedValue(
      new Error('Invalid refresh token')
    );

    const response = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'invalid-token' })
      .expect(401);

    expect(response.body.error).toBe('Invalid refresh token');
  });

  it('should return 401 for expired refresh token', async () => {
    mockAuthService.refreshAccessToken.mockRejectedValue(
      new Error('Refresh token expired')
    );

    const response = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'expired-token' })
      .expect(401);

    expect(response.body.error).toBe('Refresh token expired');
  });
});

// ==========================================
// Logout Tests
// ==========================================

describe('POST /api/auth/logout', () => {
  beforeEach(() => {
    // Mock authenticate middleware
    const { AppDataSource } = require('../../src/config/database');
    AppDataSource.getRepository.mockReturnValue({
      findOne: jest.fn().mockResolvedValue(mockUser),
    });
  });

  it('should successfully logout', async () => {
    mockAuthService.logout.mockResolvedValue(undefined);

    const response = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', 'Bearer mock-access-token')
      .send({ refreshToken: 'valid-refresh-token' })
      .expect(200);

    expect(response.body.message).toBe('Logged out successfully');
    expect(mockAuthService.logout).toHaveBeenCalledWith('valid-refresh-token');
  });

  it('should return 400 for missing refresh token in logout', async () => {
    const response = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', 'Bearer mock-access-token')
      .send({})
      .expect(400);

    expect(response.body.error).toContain('Refresh token is required');
  });

  it('should return 401 without authorization header', async () => {
    const response = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: 'valid-refresh-token' })
      .expect(401);

    expect(response.body.error).toContain('token');
  });
});

// ==========================================
// Get Current User Tests
// ==========================================

describe('GET /api/auth/me', () => {
  beforeEach(() => {
    const { AppDataSource } = require('../../src/config/database');
    AppDataSource.getRepository.mockReturnValue({
      findOne: jest.fn().mockResolvedValue(mockUser),
    });
  });

  it('should return current user info', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer mock-access-token')
      .expect(200);

    expect(response.body).toHaveProperty('user');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('should return 401 without authorization', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .expect(401);

    expect(response.body.error).toContain('token');
  });

  it('should return 401 with invalid token format', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'InvalidFormat')
      .expect(401);

    expect(response.body.error).toContain('token');
  });

  it('should return 401 with invalid token', async () => {
    const jwt = require('jsonwebtoken');
    jwt.verify.mockImplementation(() => {
      throw new Error('Invalid token');
    });

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid-token')
      .expect(401);

    expect(response.body.error).toBeDefined();

    // Restore mock
    jwt.verify.mockReturnValue({ userId: 'test-user-uuid' });
  });
});

// ==========================================
// Error Handling Tests
// ==========================================

describe('Auth API Error Handling', () => {
  it('should handle internal server errors gracefully', async () => {
    mockAuthService.register.mockRejectedValue(new Error('Database connection failed'));

    const response = await request(app)
      .post('/api/auth/register')
      .send(authFixtures.validRegistration)
      .expect(500);

    expect(response.body.error).toBe('Internal server error');
  });

  it('should handle unexpected errors in login', async () => {
    mockAuthService.login.mockRejectedValue(new Error('Unexpected error'));

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'test@example.com',
        password: 'ValidPassword123',
      })
      .expect(500);

    expect(response.body.error).toBe('Internal server error');
  });

  it('should handle unexpected errors in refresh', async () => {
    mockAuthService.refreshAccessToken.mockRejectedValue(new Error('Unexpected error'));

    const response = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'some-token' })
      .expect(500);

    expect(response.body.error).toBe('Internal server error');
  });
});

// ==========================================
// Content Type Tests
// ==========================================

describe('Auth API Content Types', () => {
  it('should accept JSON content type', async () => {
    mockAuthService.login.mockResolvedValue({
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({
        emailOrUsername: 'test@example.com',
        password: 'ValidPassword123',
      }))
      .expect(200);

    expect(response.body).toHaveProperty('accessToken');
  });

  it('should return JSON responses', async () => {
    mockAuthService.login.mockResolvedValue({
      user: mockUser,
      accessToken: 'token',
      refreshToken: 'refresh',
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrUsername: 'test@example.com',
        password: 'ValidPassword123',
      });

    expect(response.headers['content-type']).toMatch(/json/);
  });
});