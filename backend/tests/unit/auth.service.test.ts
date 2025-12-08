/**
 * Auth Service Unit Tests
 * 
 * Tests for the AuthService including:
 * - User registration
 * - User login
 * - Token refresh
 * - Logout
 */

import { authFixtures } from '../fixtures';

// ==========================================
// Mock Setup
// ==========================================

const mockUserRepository = {
  findOne: jest.fn(),
  create: jest.fn().mockImplementation((dto) => ({ id: 'new-user-uuid', ...dto })),
  save: jest.fn().mockImplementation((user) => Promise.resolve(user)),
};

const mockRefreshTokenRepository = {
  findOne: jest.fn(),
  create: jest.fn().mockImplementation((dto) => dto),
  save: jest.fn().mockImplementation((token) => Promise.resolve(token)),
};

// Mock TypeORM
jest.mock('../../src/config/database', () => ({
  AppDataSource: {
    isInitialized: true,
    getRepository: jest.fn().mockImplementation((entity: any) => {
      if (entity.name === 'User') {
        return mockUserRepository;
      }
      if (entity.name === 'RefreshToken') {
        return mockRefreshTokenRepository;
      }
      return {};
    }),
  },
}));

// Mock bcrypt
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('$2b$12$hashed-password'),
  compare: jest.fn(),
}));

// Mock jsonwebtoken
jest.mock('jsonwebtoken', () => ({
  sign: jest.fn().mockReturnValue('mock-jwt-token'),
  verify: jest.fn().mockReturnValue({ userId: 'mock-user-id' }),
}));

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import authService from '../../src/services/auth.service';

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset mock implementations
    mockUserRepository.findOne.mockResolvedValue(null);
    mockRefreshTokenRepository.findOne.mockResolvedValue(null);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  // ==========================================
  // Register Tests
  // ==========================================

  describe('register', () => {
    it('should successfully register a new user', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      mockUserRepository.findOne.mockResolvedValue(null); // No existing user
      
      const result = await authService.register(email, username, password);
      
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(email);
      expect(result.user.username).toBe(username);
    });

    it('should hash the password before saving', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      await authService.register(email, username, password);
      
      expect(bcrypt.hash).toHaveBeenCalledWith(password, 12);
      expect(mockUserRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          passwordHash: '$2b$12$hashed-password',
        })
      );
    });

    it('should generate access and refresh tokens', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      await authService.register(email, username, password);
      
      // Should call jwt.sign twice (access + refresh tokens)
      expect(jwt.sign).toHaveBeenCalledTimes(2);
    });

    it('should save refresh token to database', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      await authService.register(email, username, password);
      
      expect(mockRefreshTokenRepository.save).toHaveBeenCalled();
    });

    it('should throw error if email already exists', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      mockUserRepository.findOne.mockResolvedValue({ 
        id: 'existing-user',
        email,
        username: 'otheruser' 
      });
      
      await expect(
        authService.register(email, username, password)
      ).rejects.toThrow('Email or username already exists');
    });

    it('should throw error if username already exists', async () => {
      const { email, username, password } = authFixtures.validRegistration;
      
      mockUserRepository.findOne.mockResolvedValue({ 
        id: 'existing-user',
        email: 'other@email.com',
        username 
      });
      
      await expect(
        authService.register(email, username, password)
      ).rejects.toThrow('Email or username already exists');
    });

    describe('Email validation', () => {
      authFixtures.invalidEmails.forEach((invalidEmail) => {
        if (invalidEmail) {
          it(`should reject invalid email: "${invalidEmail}"`, async () => {
            await expect(
              authService.register(invalidEmail, 'validuser', 'ValidPass123')
            ).rejects.toThrow('Invalid email format');
          });
        }
      });
    });

    describe('Username validation', () => {
      authFixtures.invalidUsernames.forEach((invalidUsername) => {
        if (invalidUsername) {
          it(`should reject invalid username: "${invalidUsername}"`, async () => {
            await expect(
              authService.register('valid@email.com', invalidUsername, 'ValidPass123')
            ).rejects.toThrow('Invalid username format');
          });
        }
      });
    });

    describe('Password validation', () => {
      it('should reject password shorter than 8 characters', async () => {
        await expect(
          authService.register('valid@email.com', 'validuser', 'Short1')
        ).rejects.toThrow(/Password must be at least 8 characters/);
      });

      it('should reject password without uppercase letter', async () => {
        await expect(
          authService.register('valid@email.com', 'validuser', 'lowercase123')
        ).rejects.toThrow(/Password must contain at least one uppercase letter/);
      });

      it('should reject password without lowercase letter', async () => {
        await expect(
          authService.register('valid@email.com', 'validuser', 'UPPERCASE123')
        ).rejects.toThrow(/Password must contain at least one lowercase letter/);
      });

      it('should reject password without number', async () => {
        await expect(
          authService.register('valid@email.com', 'validuser', 'NoNumbersHere')
        ).rejects.toThrow(/Password must contain at least one number/);
      });
    });
  });

  // ==========================================
  // Login Tests
  // ==========================================

  describe('login', () => {
    const mockUser = {
      id: 'existing-user-uuid',
      email: 'player1@test.com',
      username: 'player1',
      passwordHash: '$2b$12$existing-hash',
      eloRating: 1000,
      lastLogin: null,
    };

    it('should successfully login with email', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      
      const result = await authService.login('player1@test.com', 'ValidPass123');
      
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result.user.email).toBe(mockUser.email);
    });

    it('should successfully login with username', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      
      const result = await authService.login('player1', 'ValidPass123');
      
      expect(result).toHaveProperty('user');
      expect(result.user.username).toBe(mockUser.username);
    });

    it('should update lastLogin timestamp', async () => {
      mockUserRepository.findOne.mockResolvedValue({ ...mockUser });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      
      await authService.login('player1@test.com', 'ValidPass123');
      
      expect(mockUserRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          lastLogin: expect.any(Date),
        })
      );
    });

    it('should throw error for non-existent user', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);
      
      await expect(
        authService.login('nonexistent@test.com', 'SomePass123')
      ).rejects.toThrow('Invalid credentials');
    });

    it('should throw error for incorrect password', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);
      
      await expect(
        authService.login('player1@test.com', 'WrongPassword123')
      ).rejects.toThrow('Invalid credentials');
    });

    it('should generate new tokens on login', async () => {
      mockUserRepository.findOne.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      
      await authService.login('player1@test.com', 'ValidPass123');
      
      expect(jwt.sign).toHaveBeenCalledTimes(2);
      expect(mockRefreshTokenRepository.save).toHaveBeenCalled();
    });
  });

  // ==========================================
  // Refresh Token Tests
  // ==========================================

  describe('refreshAccessToken', () => {
    const mockTokenRecord = {
      id: 'token-uuid',
      token: 'valid-refresh-token',
      userId: 'user-uuid',
      isRevoked: false,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      user: { id: 'user-uuid', email: 'test@test.com' },
    };

    it('should return new tokens for valid refresh token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockTokenRecord);
      
      const result = await authService.refreshAccessToken('valid-refresh-token');
      
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should revoke old refresh token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue({ ...mockTokenRecord });
      
      await authService.refreshAccessToken('valid-refresh-token');
      
      expect(mockRefreshTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          isRevoked: true,
        })
      );
    });

    it('should save new refresh token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockTokenRecord);
      
      await authService.refreshAccessToken('valid-refresh-token');
      
      // Should save twice: once to revoke old, once for new
      expect(mockRefreshTokenRepository.save).toHaveBeenCalledTimes(2);
    });

    it('should throw error for non-existent token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue(null);
      
      await expect(
        authService.refreshAccessToken('invalid-token')
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should throw error for revoked token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue({
        ...mockTokenRecord,
        isRevoked: true,
      });
      
      await expect(
        authService.refreshAccessToken('revoked-token')
      ).rejects.toThrow('Invalid refresh token');
    });

    it('should throw error for expired token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue({
        ...mockTokenRecord,
        expiresAt: new Date(Date.now() - 1000), // Expired 1 second ago
      });
      
      await expect(
        authService.refreshAccessToken('expired-token')
      ).rejects.toThrow('Refresh token expired');
    });
  });

  // ==========================================
  // Logout Tests
  // ==========================================

  describe('logout', () => {
    it('should revoke refresh token on logout', async () => {
      const mockToken = {
        id: 'token-uuid',
        token: 'valid-refresh-token',
        isRevoked: false,
      };
      mockRefreshTokenRepository.findOne.mockResolvedValue(mockToken);
      
      await authService.logout('valid-refresh-token');
      
      expect(mockRefreshTokenRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          isRevoked: true,
        })
      );
    });

    it('should handle logout with non-existent token gracefully', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue(null);
      
      // Should not throw
      await expect(
        authService.logout('non-existent-token')
      ).resolves.toBeUndefined();
    });

    it('should handle logout with already revoked token', async () => {
      mockRefreshTokenRepository.findOne.mockResolvedValue({
        id: 'token-uuid',
        token: 'already-revoked-token',
        isRevoked: true,
      });
      
      // Should still work (idempotent)
      await expect(
        authService.logout('already-revoked-token')
      ).resolves.toBeUndefined();
    });
  });
});

// ==========================================
// Validator Tests (Standalone)
// ==========================================

describe('Auth Validators', () => {
  // Import validators
  const { validateEmail, validateUsername, validatePassword } = require('../../src/utils/validators');

  describe('validateEmail', () => {
    it('should accept valid emails', () => {
      expect(validateEmail('test@example.com')).toBe(true);
      expect(validateEmail('user.name@domain.co.uk')).toBe(true);
      expect(validateEmail('user+tag@example.org')).toBe(true);
    });

    it('should reject invalid emails', () => {
      expect(validateEmail('invalid')).toBe(false);
      expect(validateEmail('invalid@')).toBe(false);
      expect(validateEmail('@invalid.com')).toBe(false);
      expect(validateEmail('invalid.com')).toBe(false);
      expect(validateEmail('')).toBe(false);
    });
  });

  describe('validateUsername', () => {
    it('should accept valid usernames', () => {
      expect(validateUsername('user')).toBe(true);
      expect(validateUsername('user123')).toBe(true);
      expect(validateUsername('User_Name')).toBe(true);
      expect(validateUsername('a'.repeat(20))).toBe(true);
    });

    it('should reject usernames that are too short', () => {
      expect(validateUsername('ab')).toBe(false);
      expect(validateUsername('a')).toBe(false);
    });

    it('should reject usernames that are too long', () => {
      expect(validateUsername('a'.repeat(21))).toBe(false);
    });

    it('should reject usernames with invalid characters', () => {
      expect(validateUsername('user name')).toBe(false);
      expect(validateUsername('user@name')).toBe(false);
      expect(validateUsername('user-name')).toBe(false);
      expect(validateUsername('user.name')).toBe(false);
    });
  });

  describe('validatePassword', () => {
    it('should accept valid passwords', () => {
      const result = validatePassword('ValidPass123');
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject passwords that are too short', () => {
      const result = validatePassword('Short1');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must be at least 8 characters long');
    });

    it('should reject passwords without uppercase', () => {
      const result = validatePassword('lowercase123');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one uppercase letter');
    });

    it('should reject passwords without lowercase', () => {
      const result = validatePassword('UPPERCASE123');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one lowercase letter');
    });

    it('should reject passwords without numbers', () => {
      const result = validatePassword('NoNumbers');
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Password must contain at least one number');
    });

    it('should return multiple errors for multiple violations', () => {
      const result = validatePassword('abc');
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(1);
    });
  });
});