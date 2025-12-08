import { Request, Response, NextFunction } from 'express';
import cacheService from '../services/cache.service';
import { logger } from '../utils/logger';

/**
 * Rate limiter factory function
 * Creates a middleware that limits the number of requests from a single client
 * 
 * @param limit - Maximum number of requests allowed within the time window
 * @param window - Time window in seconds
 * @returns Express middleware function
 * 
 * @example
 * // Allow 100 requests per minute
 * app.use('/api', rateLimiter(100, 60));
 */
export const rateLimiter = (limit: number = 100, window: number = 60) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Use authenticated user ID if available, otherwise fall back to IP
      const userId = (req as any).user?.id;
      const identifier = userId || req.ip || req.socket.remoteAddress || 'unknown';
      
      // Create a unique key based on the identifier
      const key = `${identifier}`;

      // Check rate limit
      const result = await cacheService.checkRateLimit(key, limit, window);

      // Set rate limit headers for client information
      res.setHeader('X-RateLimit-Limit', limit.toString());
      res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
      res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTime / 1000).toString());

      // If rate limit exceeded, return 429 Too Many Requests
      if (!result.allowed) {
        logger.warn('Rate limit exceeded', {
          identifier,
          limit,
          window,
          path: req.path,
          method: req.method,
        });

        res.status(429).json({
          error: 'Too many requests',
          message: `Rate limit exceeded. Please try again in ${window} seconds.`,
          retryAfter: window,
        });
        return;
      }

      next();
    } catch (error) {
      // Log error but don't block the request on rate limit errors
      logger.error('Rate limiter error', {
        error,
        path: req.path,
        method: req.method,
      });
      // On error, allow the request to proceed
      next();
    }
  };
};

/**
 * Rate limiter with custom key generator
 * Allows more granular control over rate limiting keys
 * 
 * @param keyGenerator - Function to generate the rate limit key from the request
 * @param limit - Maximum number of requests allowed
 * @param window - Time window in seconds
 */
export const customRateLimiter = (
  keyGenerator: (req: Request) => string,
  limit: number = 100,
  window: number = 60
) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const key = keyGenerator(req);
      const result = await cacheService.checkRateLimit(key, limit, window);

      res.setHeader('X-RateLimit-Limit', limit.toString());
      res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
      res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTime / 1000).toString());

      if (!result.allowed) {
        logger.warn('Custom rate limit exceeded', {
          key,
          limit,
          window,
          path: req.path,
        });

        res.status(429).json({
          error: 'Too many requests',
          message: `Rate limit exceeded. Please try again in ${window} seconds.`,
          retryAfter: window,
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Custom rate limiter error', { error });
      next();
    }
  };
};

// ==========================================
// Pre-configured Rate Limiters
// ==========================================

/**
 * Authentication rate limiter
 * Very strict limits to prevent brute force attacks
 * 5 requests per minute per IP
 */
export const authRateLimiter = rateLimiter(5, 60);

/**
 * Login-specific rate limiter
 * Even stricter for login attempts
 * 3 attempts per minute per IP
 */
export const loginRateLimiter = rateLimiter(3, 60);

/**
 * Password reset rate limiter
 * Limit password reset requests to prevent abuse
 * 2 requests per 5 minutes per IP
 */
export const passwordResetRateLimiter = rateLimiter(2, 300);

/**
 * General API rate limiter
 * Standard limit for authenticated API endpoints
 * 100 requests per minute
 */
export const apiRateLimiter = rateLimiter(100, 60);

/**
 * Game action rate limiter
 * Rate limit for game-related actions (guesses, moves)
 * 10 requests per 10 seconds
 */
export const gameRateLimiter = rateLimiter(10, 10);

/**
 * Game creation rate limiter
 * Limit how often users can create new games
 * 5 games per minute
 */
export const gameCreationRateLimiter = rateLimiter(5, 60);

/**
 * Chat rate limiter
 * Limit chat messages to prevent spam
 * 20 messages per minute
 */
export const chatRateLimiter = rateLimiter(20, 60);

/**
 * Leaderboard rate limiter
 * Rate limit for leaderboard queries
 * 30 requests per minute
 */
export const leaderboardRateLimiter = rateLimiter(30, 60);

/**
 * Search rate limiter
 * Rate limit for search operations
 * 20 requests per minute
 */
export const searchRateLimiter = rateLimiter(20, 60);

/**
 * Upload rate limiter
 * Very strict limits for file uploads
 * 5 uploads per minute
 */
export const uploadRateLimiter = rateLimiter(5, 60);

// ==========================================
// Specialized Rate Limiters
// ==========================================

/**
 * Rate limiter by endpoint
 * Creates endpoint-specific rate limiting
 * Useful for protecting specific routes differently
 */
export const endpointRateLimiter = (endpoint: string, limit: number, window: number) => {
  return customRateLimiter(
    (req: Request) => {
      const identifier = (req as any).user?.id || req.ip || 'unknown';
      return `endpoint:${endpoint}:${identifier}`;
    },
    limit,
    window
  );
};

/**
 * Rate limiter by user only (requires authentication)
 * Uses only user ID, not IP, for rate limiting
 */
export const userRateLimiter = (limit: number, window: number) => {
  return customRateLimiter(
    (req: Request) => {
      const userId = (req as any).user?.id;
      if (!userId) {
        // Fallback to IP if not authenticated
        return `ip:${req.ip || 'unknown'}`;
      }
      return `user:${userId}`;
    },
    limit,
    window
  );
};

/**
 * Sliding window rate limiter with burst allowance
 * Allows initial burst but limits sustained rate
 * 
 * @param baseLimit - Base limit for sustained requests
 * @param burstLimit - Additional burst allowance
 * @param window - Time window in seconds
 */
export const burstRateLimiter = (baseLimit: number, burstLimit: number, window: number) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const identifier = (req as any).user?.id || req.ip || 'unknown';
      
      // Check both burst and sustained limits
      const burstKey = `burst:${identifier}`;
      const sustainedKey = `sustained:${identifier}`;
      
      // Short window for burst (10 seconds)
      const burstResult = await cacheService.checkRateLimit(burstKey, burstLimit, 10);
      
      // Normal window for sustained
      const sustainedResult = await cacheService.checkRateLimit(sustainedKey, baseLimit, window);

      const allowed = burstResult.allowed && sustainedResult.allowed;
      const remaining = Math.min(burstResult.remaining, sustainedResult.remaining);

      res.setHeader('X-RateLimit-Limit', baseLimit.toString());
      res.setHeader('X-RateLimit-Remaining', remaining.toString());
      res.setHeader('X-RateLimit-Burst-Remaining', burstResult.remaining.toString());

      if (!allowed) {
        const retryAfter = burstResult.allowed ? window : 10;
        
        logger.warn('Burst rate limit exceeded', {
          identifier,
          burstAllowed: burstResult.allowed,
          sustainedAllowed: sustainedResult.allowed,
        });

        res.status(429).json({
          error: 'Too many requests',
          message: 'Rate limit exceeded. Please slow down.',
          retryAfter,
        });
        return;
      }

      next();
    } catch (error) {
      logger.error('Burst rate limiter error', { error });
      next();
    }
  };
};

/**
 * Skip rate limiting for certain conditions
 * Useful for whitelisting certain IPs or users
 * 
 * @param skipCondition - Function that returns true to skip rate limiting
 * @param limit - Rate limit for non-skipped requests
 * @param window - Time window
 */
export const conditionalRateLimiter = (
  skipCondition: (req: Request) => boolean,
  limit: number,
  window: number
) => {
  const limiter = rateLimiter(limit, window);
  
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Check if rate limiting should be skipped
    if (skipCondition(req)) {
      next();
      return;
    }
    
    // Apply normal rate limiting
    await limiter(req, res, next);
  };
};

// Example whitelist configuration
const WHITELISTED_IPS = new Set([
  '127.0.0.1',
  '::1',
  // Add more whitelisted IPs as needed
]);

/**
 * Rate limiter that skips whitelisted IPs
 */
export const whitelistRateLimiter = (limit: number, window: number) => {
  return conditionalRateLimiter(
    (req: Request) => {
      const ip = req.ip || req.socket.remoteAddress || '';
      return WHITELISTED_IPS.has(ip);
    },
    limit,
    window
  );
};