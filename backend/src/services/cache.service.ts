import redisClient from '../config/redis';
import { logger } from '../utils/logger';

/**
 * Cache key prefixes for different data types
 * Using prefixes helps organize and identify cached data
 */
const CACHE_PREFIXES = {
  LEADERBOARD: 'leaderboard',
  ACTIVE_GAME: 'game:active',
  ONLINE_PLAYERS: 'players:online',
  RATE_LIMIT: 'rate-limit',
  USER_SESSION: 'session',
  GAME_STATE: 'game:state',
} as const;

/**
 * Default TTL values in seconds
 */
const DEFAULT_TTL = {
  LEADERBOARD: 300,      // 5 minutes
  ACTIVE_GAME: 3600,     // 1 hour
  USER_SESSION: 86400,   // 24 hours
  GAME_STATE: 7200,      // 2 hours
} as const;

/**
 * CacheService - Manages all caching operations for the Wordle multiplayer game
 * Uses Redis for high-performance caching, sessions, and real-time data
 */
class CacheService {
  // ==========================================
  // Generic Cache Operations
  // ==========================================

  /**
   * Get a value from cache
   * @param key - The cache key
   * @returns The cached value or null if not found
   */
  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await redisClient.get(key);
      if (value === null) {
        return null;
      }
      return JSON.parse(value) as T;
    } catch (error) {
      logger.error('Cache get error', { key, error });
      return null;
    }
  }

  /**
   * Set a value in cache
   * @param key - The cache key
   * @param value - The value to cache (will be JSON stringified)
   * @param ttl - Time to live in seconds (optional)
   */
  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await redisClient.setex(key, ttl, serialized);
      } else {
        await redisClient.set(key, serialized);
      }
    } catch (error) {
      logger.error('Cache set error', { key, error });
      throw error;
    }
  }

  /**
   * Delete a key from cache
   * @param key - The cache key to delete
   */
  async del(key: string): Promise<void> {
    try {
      await redisClient.del(key);
    } catch (error) {
      logger.error('Cache delete error', { key, error });
      throw error;
    }
  }

  /**
   * Check if a key exists in cache
   * @param key - The cache key to check
   * @returns true if the key exists, false otherwise
   */
  async exists(key: string): Promise<boolean> {
    try {
      const result = await redisClient.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Cache exists check error', { key, error });
      return false;
    }
  }

  /**
   * Delete multiple keys matching a pattern
   * @param pattern - The pattern to match (e.g., "leaderboard:*")
   */
  async deletePattern(pattern: string): Promise<void> {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(...keys);
        logger.debug('Cache pattern deleted', { pattern, count: keys.length });
      }
    } catch (error) {
      logger.error('Cache delete pattern error', { pattern, error });
      throw error;
    }
  }

  // ==========================================
  // Leaderboard Operations (TTL: 5 minutes)
  // ==========================================

  /**
   * Build leaderboard cache key
   * @param type - Leaderboard type (e.g., 'wins', 'streak', 'speed')
   * @param period - Time period (e.g., 'daily', 'weekly', 'alltime')
   */
  private buildLeaderboardKey(type: string, period: string = 'alltime'): string {
    return `${CACHE_PREFIXES.LEADERBOARD}:${type}:${period}`;
  }

  /**
   * Get leaderboard data from cache
   * @param type - Leaderboard type
   * @param period - Time period (optional, defaults to 'alltime')
   * @returns Array of leaderboard entries or empty array
   */
  async getLeaderboard(type: string, period: string = 'alltime'): Promise<any[]> {
    try {
      const key = this.buildLeaderboardKey(type, period);
      const data = await this.get<any[]>(key);
      return data || [];
    } catch (error) {
      logger.error('Get leaderboard error', { type, period, error });
      return [];
    }
  }

  /**
   * Cache leaderboard data
   * @param type - Leaderboard type
   * @param data - Array of leaderboard entries
   * @param period - Time period (optional, defaults to 'alltime')
   */
  async setLeaderboard(type: string, data: any[], period: string = 'alltime'): Promise<void> {
    try {
      const key = this.buildLeaderboardKey(type, period);
      await this.set(key, data, DEFAULT_TTL.LEADERBOARD);
      logger.debug('Leaderboard cached', { type, period, entries: data.length });
    } catch (error) {
      logger.error('Set leaderboard error', { type, period, error });
      throw error;
    }
  }

  /**
   * Invalidate all leaderboard caches
   * Use this when leaderboard data changes significantly
   */
  async invalidateLeaderboards(): Promise<void> {
    try {
      await this.deletePattern(`${CACHE_PREFIXES.LEADERBOARD}:*`);
      logger.info('All leaderboard caches invalidated');
    } catch (error) {
      logger.error('Invalidate leaderboards error', { error });
      throw error;
    }
  }

  /**
   * Invalidate specific leaderboard cache
   * @param type - Leaderboard type
   * @param period - Time period (optional)
   */
  async invalidateLeaderboard(type: string, period?: string): Promise<void> {
    try {
      if (period) {
        const key = this.buildLeaderboardKey(type, period);
        await this.del(key);
      } else {
        await this.deletePattern(`${CACHE_PREFIXES.LEADERBOARD}:${type}:*`);
      }
      logger.debug('Leaderboard cache invalidated', { type, period });
    } catch (error) {
      logger.error('Invalidate leaderboard error', { type, period, error });
      throw error;
    }
  }

  // ==========================================
  // Active Games Operations (TTL: 1 hour)
  // ==========================================

  /**
   * Build active game cache key
   * @param gameId - The game ID
   */
  private buildActiveGameKey(gameId: string): string {
    return `${CACHE_PREFIXES.ACTIVE_GAME}:${gameId}`;
  }

  /**
   * Get active game state from cache
   * @param gameId - The game ID
   * @returns Game state object or null if not found
   */
  async getActiveGame(gameId: string): Promise<any | null> {
    try {
      const key = this.buildActiveGameKey(gameId);
      return await this.get<any>(key);
    } catch (error) {
      logger.error('Get active game error', { gameId, error });
      return null;
    }
  }

  /**
   * Cache active game state
   * @param gameId - The game ID
   * @param data - Game state data
   */
  async setActiveGame(gameId: string, data: any): Promise<void> {
    try {
      const key = this.buildActiveGameKey(gameId);
      await this.set(key, data, DEFAULT_TTL.ACTIVE_GAME);
      
      // Also add to active games set for tracking
      await redisClient.sadd(`${CACHE_PREFIXES.ACTIVE_GAME}:list`, gameId);
      
      logger.debug('Active game cached', { gameId });
    } catch (error) {
      logger.error('Set active game error', { gameId, error });
      throw error;
    }
  }

  /**
   * Delete active game from cache
   * @param gameId - The game ID
   */
  async deleteActiveGame(gameId: string): Promise<void> {
    try {
      const key = this.buildActiveGameKey(gameId);
      await this.del(key);
      
      // Also remove from active games set
      await redisClient.srem(`${CACHE_PREFIXES.ACTIVE_GAME}:list`, gameId);
      
      logger.debug('Active game deleted from cache', { gameId });
    } catch (error) {
      logger.error('Delete active game error', { gameId, error });
      throw error;
    }
  }

  /**
   * Get list of all active game IDs
   * @returns Array of active game IDs
   */
  async getActiveGamesList(): Promise<string[]> {
    try {
      const gameIds = await redisClient.smembers(`${CACHE_PREFIXES.ACTIVE_GAME}:list`);
      return gameIds;
    } catch (error) {
      logger.error('Get active games list error', { error });
      return [];
    }
  }

  /**
   * Update specific game field without replacing entire state
   * @param gameId - The game ID
   * @param field - Field name to update
   * @param value - New value
   */
  async updateActiveGameField(gameId: string, field: string, value: any): Promise<void> {
    try {
      const game = await this.getActiveGame(gameId);
      if (game) {
        game[field] = value;
        await this.setActiveGame(gameId, game);
      }
    } catch (error) {
      logger.error('Update active game field error', { gameId, field, error });
      throw error;
    }
  }

  // ==========================================
  // Online Players Operations (Redis Set)
  // ==========================================

  /**
   * Add a player to the online players set
   * @param userId - The user ID
   */
  async addOnlinePlayer(userId: string): Promise<void> {
    try {
      await redisClient.sadd(CACHE_PREFIXES.ONLINE_PLAYERS, userId);
      // Set individual player key with expiry for auto-cleanup
      await redisClient.setex(`${CACHE_PREFIXES.ONLINE_PLAYERS}:${userId}`, 300, Date.now().toString());
      logger.debug('Player marked as online', { userId });
    } catch (error) {
      logger.error('Add online player error', { userId, error });
      throw error;
    }
  }

  /**
   * Remove a player from the online players set
   * @param userId - The user ID
   */
  async removeOnlinePlayer(userId: string): Promise<void> {
    try {
      await redisClient.srem(CACHE_PREFIXES.ONLINE_PLAYERS, userId);
      await redisClient.del(`${CACHE_PREFIXES.ONLINE_PLAYERS}:${userId}`);
      logger.debug('Player marked as offline', { userId });
    } catch (error) {
      logger.error('Remove online player error', { userId, error });
      throw error;
    }
  }

  /**
   * Get all online player IDs
   * @returns Array of online player user IDs
   */
  async getOnlinePlayers(): Promise<string[]> {
    try {
      const players = await redisClient.smembers(CACHE_PREFIXES.ONLINE_PLAYERS);
      return players;
    } catch (error) {
      logger.error('Get online players error', { error });
      return [];
    }
  }

  /**
   * Check if a specific player is online
   * @param userId - The user ID to check
   * @returns true if player is online, false otherwise
   */
  async isPlayerOnline(userId: string): Promise<boolean> {
    try {
      const result = await redisClient.sismember(CACHE_PREFIXES.ONLINE_PLAYERS, userId);
      return result === 1;
    } catch (error) {
      logger.error('Is player online check error', { userId, error });
      return false;
    }
  }

  /**
   * Get count of online players
   * @returns Number of online players
   */
  async getOnlinePlayersCount(): Promise<number> {
    try {
      const count = await redisClient.scard(CACHE_PREFIXES.ONLINE_PLAYERS);
      return count;
    } catch (error) {
      logger.error('Get online players count error', { error });
      return 0;
    }
  }

  /**
   * Refresh player's online status (heartbeat)
   * Call this periodically to keep player marked as online
   * @param userId - The user ID
   */
  async refreshPlayerOnline(userId: string): Promise<void> {
    try {
      await redisClient.setex(`${CACHE_PREFIXES.ONLINE_PLAYERS}:${userId}`, 300, Date.now().toString());
    } catch (error) {
      logger.error('Refresh player online error', { userId, error });
    }
  }

  // ==========================================
  // Rate Limiting Operations
  // ==========================================

  /**
   * Check rate limit for a given key
   * Uses sliding window algorithm with Redis
   * @param key - The rate limit key (e.g., 'api:userId' or 'auth:ip')
   * @param limit - Maximum number of requests allowed
   * @param window - Time window in seconds
   * @returns Object with allowed (boolean) and remaining (number of requests left)
   */
  async checkRateLimit(
    key: string,
    limit: number,
    window: number
  ): Promise<{ allowed: boolean; remaining: number; resetTime: number }> {
    try {
      const now = Date.now();
      const windowStart = now - window * 1000;
      const rateLimitKey = `${CACHE_PREFIXES.RATE_LIMIT}:${key}`;

      // Use Redis transaction for atomic operation
      const pipeline = redisClient.pipeline();
      
      // Remove old entries outside the window
      pipeline.zremrangebyscore(rateLimitKey, 0, windowStart);
      
      // Count current requests in window
      pipeline.zcard(rateLimitKey);
      
      // Add current request
      pipeline.zadd(rateLimitKey, now, `${now}-${Math.random()}`);
      
      // Set expiry on the key
      pipeline.expire(rateLimitKey, window);
      
      const results = await pipeline.exec();
      
      // Get the count from the second command (index 1)
      const count = results ? (results[1][1] as number) : 0;
      
      const allowed = count < limit;
      const remaining = Math.max(0, limit - count - 1);
      const resetTime = now + window * 1000;

      if (!allowed) {
        logger.warn('Rate limit exceeded', { key, limit, window, count });
      }

      return { allowed, remaining, resetTime };
    } catch (error) {
      logger.error('Check rate limit error', { key, error });
      // On error, allow the request but don't track it
      return { allowed: true, remaining: limit, resetTime: Date.now() + window * 1000 };
    }
  }

  /**
   * Reset rate limit for a specific key
   * @param key - The rate limit key to reset
   */
  async resetRateLimit(key: string): Promise<void> {
    try {
      const rateLimitKey = `${CACHE_PREFIXES.RATE_LIMIT}:${key}`;
      await redisClient.del(rateLimitKey);
      logger.debug('Rate limit reset', { key });
    } catch (error) {
      logger.error('Reset rate limit error', { key, error });
    }
  }

  // ==========================================
  // Session Operations
  // ==========================================

  /**
   * Store user session data
   * @param userId - The user ID
   * @param sessionData - Session data to store
   * @param ttl - Time to live in seconds (default: 24 hours)
   */
  async setUserSession(userId: string, sessionData: any, ttl: number = DEFAULT_TTL.USER_SESSION): Promise<void> {
    try {
      const key = `${CACHE_PREFIXES.USER_SESSION}:${userId}`;
      await this.set(key, sessionData, ttl);
      logger.debug('User session cached', { userId });
    } catch (error) {
      logger.error('Set user session error', { userId, error });
      throw error;
    }
  }

  /**
   * Get user session data
   * @param userId - The user ID
   * @returns Session data or null if not found
   */
  async getUserSession(userId: string): Promise<any | null> {
    try {
      const key = `${CACHE_PREFIXES.USER_SESSION}:${userId}`;
      return await this.get<any>(key);
    } catch (error) {
      logger.error('Get user session error', { userId, error });
      return null;
    }
  }

  /**
   * Delete user session
   * @param userId - The user ID
   */
  async deleteUserSession(userId: string): Promise<void> {
    try {
      const key = `${CACHE_PREFIXES.USER_SESSION}:${userId}`;
      await this.del(key);
      logger.debug('User session deleted', { userId });
    } catch (error) {
      logger.error('Delete user session error', { userId, error });
      throw error;
    }
  }

  // ==========================================
  // Utility Operations
  // ==========================================

  /**
   * Flush all cache data (use with caution!)
   * This will clear ALL data in the current Redis database
   */
  async flushAll(): Promise<void> {
    try {
      await redisClient.flushdb();
      logger.warn('All cache data flushed');
    } catch (error) {
      logger.error('Flush all cache error', { error });
      throw error;
    }
  }

  /**
   * Get cache statistics
   * @returns Object with cache statistics
   */
  async getStats(): Promise<{
    onlinePlayers: number;
    activeGames: number;
    memoryUsage: string;
  }> {
    try {
      const [onlinePlayers, activeGames, info] = await Promise.all([
        this.getOnlinePlayersCount(),
        redisClient.scard(`${CACHE_PREFIXES.ACTIVE_GAME}:list`),
        redisClient.info('memory'),
      ]);

      // Extract memory usage from info
      const memoryMatch = info.match(/used_memory_human:([^\r\n]+)/);
      const memoryUsage = memoryMatch ? memoryMatch[1] : 'unknown';

      return {
        onlinePlayers,
        activeGames,
        memoryUsage,
      };
    } catch (error) {
      logger.error('Get cache stats error', { error });
      return {
        onlinePlayers: 0,
        activeGames: 0,
        memoryUsage: 'unknown',
      };
    }
  }
}

// Export singleton instance
export default new CacheService();

// Export class for testing purposes
export { CacheService };