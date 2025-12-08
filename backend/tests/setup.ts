/**
 * Jest Test Setup
 *
 * This file is executed before all tests to set up the test environment.
 * It configures mocks, initializes test database connections, and provides
 * global test utilities.
 */

import 'reflect-metadata';

// ==========================================
// Environment Variables for Testing
// ==========================================

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-purposes';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing';
process.env.JWT_EXPIRE = '15m';
process.env.JWT_REFRESH_EXPIRE = '7d';

// ==========================================
// Global Mocks
// ==========================================

// Mock the logger to avoid cluttering test output
jest.mock('../src/utils/logger', () => ({
  logger: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  },
}));

// Mock Redis/Cache service for unit tests
jest.mock('../src/services/cache.service', () => ({
  default: {
    setActiveGame: jest.fn().mockResolvedValue(undefined),
    getActiveGame: jest.fn().mockResolvedValue(null),
    deleteActiveGame: jest.fn().mockResolvedValue(undefined),
    updateActiveGameField: jest.fn().mockResolvedValue(undefined),
    setUserSession: jest.fn().mockResolvedValue(undefined),
    getUserSession: jest.fn().mockResolvedValue(null),
    deleteUserSession: jest.fn().mockResolvedValue(undefined),
  },
  __esModule: true,
}));

// ==========================================
// Global Test Utilities
// ==========================================

/**
 * Wait for a specified number of milliseconds
 */
export const wait = (ms: number): Promise<void> => 
  new Promise(resolve => setTimeout(resolve, ms));

/**
 * Generate a random string for testing
 */
export const randomString = (length: number = 10): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Generate a random email for testing
 */
export const randomEmail = (): string => 
  `test.${randomString(8)}@example.com`;

/**
 * Generate a random username for testing
 */
export const randomUsername = (): string => 
  `user_${randomString(8)}`;

/**
 * Generate a valid password for testing
 */
export const validPassword = 'TestPassword123';

// ==========================================
// Jest Configuration
// ==========================================

// Increase timeout for async operations
jest.setTimeout(30000);

// Global beforeAll hook
beforeAll(() => {
  // Any global setup
});

// Global afterAll hook
afterAll(() => {
  // Clean up any resources
  jest.clearAllMocks();
});

// Reset mocks between tests
beforeEach(() => {
  jest.clearAllMocks();
});