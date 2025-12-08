import Redis from 'ioredis';
import { logger } from '../utils/logger';

/**
 * Redis client configuration for the Wordle multiplayer game
 * Handles caching, sessions, and real-time data management
 */
const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD || undefined,
  db: parseInt(process.env.REDIS_DB || '0'),
  // Retry strategy with exponential backoff
  retryStrategy: (times: number) => {
    if (times > 10) {
      logger.error('Redis: Max retry attempts reached, giving up');
      return null; // Stop retrying
    }
    const delay = Math.min(times * 50, 2000);
    logger.warn(`Redis: Retrying connection in ${delay}ms (attempt ${times})`);
    return delay;
  },
  // Connection options
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

// Event handlers for Redis connection lifecycle
redisClient.on('connect', () => {
  logger.info('Redis: Connecting...');
});

redisClient.on('ready', () => {
  logger.info('Redis: Connected successfully and ready to accept commands');
});

redisClient.on('error', (err: Error) => {
  logger.error('Redis error:', { error: err.message, stack: err.stack });
});

redisClient.on('close', () => {
  logger.warn('Redis: Connection closed');
});

redisClient.on('reconnecting', () => {
  logger.info('Redis: Attempting to reconnect...');
});

redisClient.on('end', () => {
  logger.info('Redis: Connection ended');
});

/**
 * Graceful shutdown helper
 * Call this function when shutting down the application
 */
export const closeRedisConnection = async (): Promise<void> => {
  try {
    await redisClient.quit();
    logger.info('Redis: Connection closed gracefully');
  } catch (error) {
    logger.error('Redis: Error during graceful shutdown', { error });
    redisClient.disconnect();
  }
};

/**
 * Health check for Redis connection
 * @returns Promise<boolean> - true if Redis is connected and responding
 */
export const isRedisHealthy = async (): Promise<boolean> => {
  try {
    const result = await redisClient.ping();
    return result === 'PONG';
  } catch (error) {
    logger.error('Redis health check failed', { error });
    return false;
  }
};

export default redisClient;