import { Repository, MoreThanOrEqual, In, IsNull, LessThan } from 'typeorm';
import { AppDataSource } from '../config/database';
import { Leaderboard, LeaderboardType } from '../entities/Leaderboard.entity';
import { User } from '../entities/User.entity';
import { Friendship, FriendshipStatus } from '../entities/Friendship.entity';
import cacheService from './cache.service';
import { logger } from '../utils/logger';

// ==========================================
// LEADERBOARD SERVICE
// ==========================================

/**
 * Game mode types used for score calculation
 */
type GameMode = 'daily' | 'practice' | 'multiplayer' | 'private';

/**
 * Leaderboard entry with user details
 */
interface LeaderboardEntryWithUser {
  rank: number;
  userId: string;
  username: string;
  avatarUrl: string | null;
  score: number;
  eloRating: number;
  gamesPlayed: number;
  wins: number;
  winRate: number;
}

/**
 * Result of getUserRank method
 */
interface UserRankResult {
  rank: number | null;
  entry: LeaderboardEntryWithUser | null;
}

/**
 * LeaderboardService handles all leaderboard-related operations
 * Including score updates, rankings, and cache management
 */
class LeaderboardService {
  private leaderboardRepo: Repository<Leaderboard>;
  private userRepo: Repository<User>;
  private friendshipRepo: Repository<Friendship>;

  // Cache TTL in seconds (5 minutes)
  private readonly CACHE_TTL = 5 * 60;

  constructor() {
    this.leaderboardRepo = AppDataSource.getRepository(Leaderboard);
    this.userRepo = AppDataSource.getRepository(User);
    this.friendshipRepo = AppDataSource.getRepository(Friendship);
  }

  // ==========================================
  // SCORE CALCULATION HELPERS
  // ==========================================

  /**
   * Calculate score based on game mode and performance
   * @param gameMode - The game mode played
   * @param won - Whether the player won
   * @param attempts - Number of attempts used (1-6)
   * @param timeTaken - Time taken in seconds (optional)
   */
  private calculateScore(
    gameMode: GameMode,
    won: boolean,
    attempts: number = 6,
    timeTaken?: number
  ): number {
    if (!won) {
      // Losing gives a small participation score
      return 5;
    }

    // Base score for winning
    let baseScore = 100;

    // Game mode multiplier
    const modeMultipliers: Record<GameMode, number> = {
      daily: 1.5,      // Daily challenges are worth more
      multiplayer: 1.3, // Multiplayer is competitive
      private: 1.0,     // Private games are standard
      practice: 0.8,    // Practice games worth less
    };

    // Attempts bonus (fewer attempts = more points)
    const attemptBonus = Math.max(0, (6 - attempts) * 20);

    // Time bonus (faster = more points, max 50 bonus)
    let timeBonus = 0;
    if (timeTaken && timeTaken > 0) {
      // Under 60 seconds gets full bonus, scales down to 0 at 5 minutes
      timeBonus = Math.max(0, Math.min(50, Math.floor((300 - timeTaken) / 5)));
    }

    const totalScore = Math.floor(
      (baseScore + attemptBonus + timeBonus) * modeMultipliers[gameMode]
    );

    return totalScore;
  }

  // ==========================================
  // PERIOD CALCULATION
  // ==========================================

  /**
   * Calculate the start date of a period
   * @param type - Leaderboard type (daily, weekly, monthly)
   * @returns Date string in YYYY-MM-DD format or null for all_time
   */
  calculatePeriodStart(type: LeaderboardType): string | null {
    const now = new Date();

    switch (type) {
      case LeaderboardType.DAILY: {
        // Start of today (UTC)
        const daily = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate()
        ));
        return daily.toISOString().split('T')[0];
      }

      case LeaderboardType.WEEKLY: {
        // Start of current week (Monday, UTC)
        const dayOfWeek = now.getUTCDay();
        const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Monday = 0
        const weekly = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate() - diff
        ));
        return weekly.toISOString().split('T')[0];
      }

      case LeaderboardType.MONTHLY: {
        // Start of current month (UTC)
        const monthly = new Date(Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          1
        ));
        return monthly.toISOString().split('T')[0];
      }

      case LeaderboardType.ALL_TIME:
      default:
        return null;
    }
  }

  /**
   * Get or create a leaderboard entry for a user
   */
  private async getOrCreateEntry(
    userId: string,
    type: LeaderboardType,
    periodStart: string | null
  ): Promise<Leaderboard> {
    const whereCondition = periodStart === null
      ? { userId, leaderboardType: type, periodStart: IsNull() }
      : { userId, leaderboardType: type, periodStart };

    let entry = await this.leaderboardRepo.findOne({
      where: whereCondition as any,
    });

    if (!entry) {
      entry = this.leaderboardRepo.create({
        userId,
        leaderboardType: type,
        periodStart,
        score: 0,
        gamesPlayed: 0,
        wins: 0,
        rank: 0,
      });
      await this.leaderboardRepo.save(entry);
    }

    return entry;
  }

  // ==========================================
  // LEADERBOARD UPDATE
  // ==========================================

  /**
   * Update leaderboard entries for a user after a game
   * Updates all time periods (daily, weekly, monthly, all-time)
   * 
   * @param userId - The user's ID
   * @param gameMode - The game mode played
   * @param won - Whether the player won
   * @param attempts - Number of attempts used
   * @param timeTaken - Time taken in seconds
   */
  async updateLeaderboard(
    userId: string,
    gameMode: GameMode,
    won: boolean,
    attempts: number = 6,
    timeTaken?: number
  ): Promise<void> {
    try {
      const score = this.calculateScore(gameMode, won, attempts, timeTaken);
      const leaderboardTypes = [
        LeaderboardType.DAILY,
        LeaderboardType.WEEKLY,
        LeaderboardType.MONTHLY,
        LeaderboardType.ALL_TIME,
      ];

      // Update all leaderboard types
      await Promise.all(
        leaderboardTypes.map(async (type) => {
          const periodStart = this.calculatePeriodStart(type);
          const entry = await this.getOrCreateEntry(userId, type, periodStart);

          // Update entry
          entry.score += score;
          entry.gamesPlayed += 1;
          if (won) {
            entry.wins += 1;
          }

          await this.leaderboardRepo.save(entry);

          // Invalidate cache for this leaderboard type
          await cacheService.invalidateLeaderboard('main', this.typeToString(type));
        })
      );

      // Update rankings for all leaderboard types
      await this.updateAllRankings();

      logger.info('Leaderboard updated', {
        userId,
        gameMode,
        won,
        score,
      });
    } catch (error) {
      logger.error('Error updating leaderboard', { userId, gameMode, error });
      throw error;
    }
  }

  /**
   * Update rankings for all periods
   */
  private async updateAllRankings(): Promise<void> {
    const types = [
      LeaderboardType.DAILY,
      LeaderboardType.WEEKLY,
      LeaderboardType.MONTHLY,
      LeaderboardType.ALL_TIME,
    ];

    await Promise.all(
      types.map((type) => this.updateRankingsForType(type))
    );
  }

  /**
   * Update rankings for a specific leaderboard type
   */
  private async updateRankingsForType(type: LeaderboardType): Promise<void> {
    const periodStart = this.calculatePeriodStart(type);

    const whereCondition = periodStart === null
      ? { leaderboardType: type, periodStart: IsNull() }
      : { leaderboardType: type, periodStart };

    // Get all entries for this period, ordered by score
    const entries = await this.leaderboardRepo.find({
      where: whereCondition as any,
      order: {
        score: 'DESC',
        wins: 'DESC',
        gamesPlayed: 'ASC',
      },
    });

    // Assign ranks
    let currentRank = 1;
    let previousScore = -1;
    let sameRankCount = 0;

    for (const entry of entries) {
      if (entry.score === previousScore) {
        // Same score, same rank
        sameRankCount++;
      } else {
        // Different score, new rank (accounting for ties)
        currentRank += sameRankCount;
        sameRankCount = 1;
        previousScore = entry.score;
      }

      entry.rank = currentRank;
    }

    // Save all updated entries
    await this.leaderboardRepo.save(entries);
  }

  // ==========================================
  // LEADERBOARD RETRIEVAL
  // ==========================================

  /**
   * Get leaderboard entries for a specific type and period
   * Uses Redis cache with 5-minute TTL
   * 
   * @param type - Leaderboard type string (daily, weekly, monthly, alltime)
   * @param period - Period date (optional, auto-calculated if not provided)
   * @param limit - Maximum number of entries to return (default: 100)
   */
  async getLeaderboard(
    type: string,
    period?: string,
    limit: number = 100
  ): Promise<LeaderboardEntryWithUser[]> {
    const leaderboardType = this.stringToType(type);
    const periodStart = period || this.calculatePeriodStart(leaderboardType);
    const cacheKey = `${type}:${periodStart || 'alltime'}`;

    try {
      // Check cache first
      const cached = await cacheService.getLeaderboard('main', cacheKey);
      if (cached && cached.length > 0) {
        return cached.slice(0, limit);
      }

      const whereCondition = periodStart === null
        ? { leaderboardType, periodStart: IsNull() }
        : { leaderboardType, periodStart };

      // Fetch from database
      const entries = await this.leaderboardRepo.find({
        where: whereCondition as any,
        order: {
          rank: 'ASC',
          score: 'DESC',
        },
        take: limit,
        relations: ['user'],
      });

      // Transform to response format
      const result: LeaderboardEntryWithUser[] = entries.map((entry) => ({
        rank: entry.rank,
        userId: entry.userId,
        username: entry.user?.username || 'Unknown',
        avatarUrl: entry.user?.avatarUrl || null,
        score: entry.score,
        eloRating: entry.user?.eloRating || 1000,
        gamesPlayed: entry.gamesPlayed,
        wins: entry.wins,
        winRate: entry.gamesPlayed > 0
          ? Math.round((entry.wins / entry.gamesPlayed) * 100)
          : 0,
      }));

      // Cache the results
      await cacheService.setLeaderboard('main', result, cacheKey);

      return result;
    } catch (error) {
      logger.error('Error fetching leaderboard', { type, period, error });
      throw error;
    }
  }

  /**
   * Get friends leaderboard for a user
   * Shows only the user's friends (and themselves)
   * 
   * @param userId - The user's ID
   * @param limit - Maximum entries to return
   */
  async getFriendsLeaderboard(
    userId: string,
    limit: number = 50
  ): Promise<LeaderboardEntryWithUser[]> {
    const cacheKey = `friends:${userId}`;

    try {
      // Check cache
      const cached = await cacheService.getLeaderboard('friends', cacheKey);
      if (cached && cached.length > 0) {
        return cached;
      }

      // Get user's friends
      const friendships = await this.friendshipRepo.find({
        where: [
          { userId, status: FriendshipStatus.ACCEPTED },
          { friendId: userId, status: FriendshipStatus.ACCEPTED },
        ],
      });

      // Extract friend IDs
      const friendIds = friendships.map((f) =>
        f.userId === userId ? f.friendId : f.userId
      );

      // Include the user themselves
      const userIds = [userId, ...friendIds];

      if (userIds.length === 0) {
        return [];
      }

      // Get all-time leaderboard entries for friends
      const entries = await this.leaderboardRepo.find({
        where: {
          userId: In(userIds),
          leaderboardType: LeaderboardType.ALL_TIME,
          periodStart: IsNull(),
        } as any,
        order: {
          score: 'DESC',
        },
        take: limit,
        relations: ['user'],
      });

      // Assign friend-specific ranks
      const result: LeaderboardEntryWithUser[] = entries.map((entry, index) => ({
        rank: index + 1,
        userId: entry.userId,
        username: entry.user?.username || 'Unknown',
        avatarUrl: entry.user?.avatarUrl || null,
        score: entry.score,
        eloRating: entry.user?.eloRating || 1000,
        gamesPlayed: entry.gamesPlayed,
        wins: entry.wins,
        winRate: entry.gamesPlayed > 0
          ? Math.round((entry.wins / entry.gamesPlayed) * 100)
          : 0,
      }));

      // Cache with shorter TTL for friends (2 minutes)
      await cacheService.set(
        `leaderboard:friends:${cacheKey}`,
        result,
        120
      );

      return result;
    } catch (error) {
      logger.error('Error fetching friends leaderboard', { userId, error });
      throw error;
    }
  }

  /**
   * Get a user's rank and stats for a specific leaderboard type
   * 
   * @param userId - The user's ID
   * @param type - Leaderboard type string
   */
  async getUserRank(userId: string, type: string): Promise<UserRankResult> {
    try {
      const leaderboardType = this.stringToType(type);
      const periodStart = this.calculatePeriodStart(leaderboardType);

      const whereCondition = periodStart === null
        ? { userId, leaderboardType, periodStart: IsNull() }
        : { userId, leaderboardType, periodStart };

      const entry = await this.leaderboardRepo.findOne({
        where: whereCondition as any,
        relations: ['user'],
      });

      if (!entry) {
        return { rank: null, entry: null };
      }

      return {
        rank: entry.rank,
        entry: {
          rank: entry.rank,
          userId: entry.userId,
          username: entry.user?.username || 'Unknown',
          avatarUrl: entry.user?.avatarUrl || null,
          score: entry.score,
          eloRating: entry.user?.eloRating || 1000,
          gamesPlayed: entry.gamesPlayed,
          wins: entry.wins,
          winRate: entry.gamesPlayed > 0
            ? Math.round((entry.wins / entry.gamesPlayed) * 100)
            : 0,
        },
      };
    } catch (error) {
      logger.error('Error fetching user rank', { userId, type, error });
      throw error;
    }
  }

  /**
   * Get user's rank across all leaderboard types
   */
  async getAllUserRanks(userId: string): Promise<Record<string, UserRankResult>> {
    const types = ['daily', 'weekly', 'monthly', 'alltime'];
    const results: Record<string, UserRankResult> = {};

    await Promise.all(
      types.map(async (type) => {
        results[type] = await this.getUserRank(userId, type);
      })
    );

    return results;
  }

  // ==========================================
  // LEADERBOARD RESET
  // ==========================================

  /**
   * Reset leaderboard for a specific type
   * Called by cron jobs for daily/weekly/monthly resets
   * 
   * @param type - The leaderboard type to reset
   */
  async resetLeaderboard(type: LeaderboardType): Promise<void> {
    try {
      const periodStart = this.calculatePeriodStart(type);

      // Delete all entries for this period (not all-time)
      if (type !== LeaderboardType.ALL_TIME && periodStart) {
        await this.leaderboardRepo.delete({
          leaderboardType: type,
          periodStart,
        } as any);
      }

      // Invalidate cache
      await cacheService.invalidateLeaderboard('main', this.typeToString(type));

      logger.info('Leaderboard reset', { type, periodStart });
    } catch (error) {
      logger.error('Error resetting leaderboard', { type, error });
      throw error;
    }
  }

  /**
   * Clear old leaderboard entries (data retention)
   * Keeps last 90 days of daily data, 12 weeks of weekly, 12 months of monthly
   */
  async cleanOldEntries(): Promise<void> {
    try {
      const now = new Date();

      // Clean daily entries older than 90 days
      const dailyCutoff = new Date(now);
      dailyCutoff.setDate(dailyCutoff.getDate() - 90);
      await this.leaderboardRepo
        .createQueryBuilder()
        .delete()
        .from(Leaderboard)
        .where('leaderboard_type = :type', { type: LeaderboardType.DAILY })
        .andWhere('period_start < :cutoff', { cutoff: dailyCutoff.toISOString().split('T')[0] })
        .execute();

      // Clean weekly entries older than 12 weeks
      const weeklyCutoff = new Date(now);
      weeklyCutoff.setDate(weeklyCutoff.getDate() - 84);
      await this.leaderboardRepo
        .createQueryBuilder()
        .delete()
        .from(Leaderboard)
        .where('leaderboard_type = :type', { type: LeaderboardType.WEEKLY })
        .andWhere('period_start < :cutoff', { cutoff: weeklyCutoff.toISOString().split('T')[0] })
        .execute();

      // Clean monthly entries older than 12 months
      const monthlyCutoff = new Date(now);
      monthlyCutoff.setMonth(monthlyCutoff.getMonth() - 12);
      await this.leaderboardRepo
        .createQueryBuilder()
        .delete()
        .from(Leaderboard)
        .where('leaderboard_type = :type', { type: LeaderboardType.MONTHLY })
        .andWhere('period_start < :cutoff', { cutoff: monthlyCutoff.toISOString().split('T')[0] })
        .execute();

      logger.info('Old leaderboard entries cleaned');
    } catch (error) {
      logger.error('Error cleaning old entries', { error });
      throw error;
    }
  }

  // ==========================================
  // HELPERS
  // ==========================================

  /**
   * Convert string type to LeaderboardType enum
   */
  private stringToType(type: string): LeaderboardType {
    const mapping: Record<string, LeaderboardType> = {
      daily: LeaderboardType.DAILY,
      weekly: LeaderboardType.WEEKLY,
      monthly: LeaderboardType.MONTHLY,
      alltime: LeaderboardType.ALL_TIME,
      all_time: LeaderboardType.ALL_TIME,
    };
    return mapping[type.toLowerCase()] || LeaderboardType.ALL_TIME;
  }

  /**
   * Convert LeaderboardType enum to string
   */
  private typeToString(type: LeaderboardType): string {
    const mapping: Record<LeaderboardType, string> = {
      [LeaderboardType.DAILY]: 'daily',
      [LeaderboardType.WEEKLY]: 'weekly',
      [LeaderboardType.MONTHLY]: 'monthly',
      [LeaderboardType.ALL_TIME]: 'alltime',
    };
    return mapping[type];
  }
}

// Export singleton instance
export default new LeaderboardService();

// Export class for testing
export { LeaderboardService };