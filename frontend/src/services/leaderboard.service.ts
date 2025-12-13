// TODO: remove unused import
// import api, { apiMethods, parseApiError, ApiError } from './api';
import { apiMethods, parseApiError } from './api';
import { LeaderboardEntry, LeaderboardPeriod } from '@/types';

// ==========================================
// LEADERBOARD SERVICE - FRONTEND
// ==========================================

/**
 * Response structure for leaderboard API calls
 */
interface LeaderboardResponse {
  success: boolean;
  data: {
    period: string;
    entries: LeaderboardEntry[];
    userRank: number | null;
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

/**
 * Response structure for user ranks API call
 */
interface UserRanksResponse {
  success: boolean;
  data: {
    userId: string;
    username: string;
    ranks: {
      daily: RankEntry | null;
      weekly: RankEntry | null;
      monthly: RankEntry | null;
      allTime: RankEntry | null;
      friends: RankEntry | null;
    };
  };
}

/**
 * Individual rank entry
 */
interface RankEntry {
  rank: number | null;
  entry: LeaderboardEntry | null;
}

/**
 * Options for fetching leaderboard
 */
interface LeaderboardOptions {
  page?: number;
  limit?: number;
}

/**
 * LeaderboardService handles all leaderboard-related API calls
 */
class LeaderboardService {
  private readonly baseUrl = '/leaderboards';

  /**
   * Get daily leaderboard
   * @param options - Pagination options
   */
  async getDaily(options: LeaderboardOptions = {}): Promise<LeaderboardResponse['data']> {
    try {
      const { page = 1, limit = 50 } = options;
      const response = await apiMethods.get<LeaderboardResponse>(
        `${this.baseUrl}/daily?page=${page}&limit=${limit}`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get weekly leaderboard
   * @param options - Pagination options
   */
  async getWeekly(options: LeaderboardOptions = {}): Promise<LeaderboardResponse['data']> {
    try {
      const { page = 1, limit = 50 } = options;
      const response = await apiMethods.get<LeaderboardResponse>(
        `${this.baseUrl}/weekly?page=${page}&limit=${limit}`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get monthly leaderboard
   * @param options - Pagination options
   */
  async getMonthly(options: LeaderboardOptions = {}): Promise<LeaderboardResponse['data']> {
    try {
      const { page = 1, limit = 50 } = options;
      const response = await apiMethods.get<LeaderboardResponse>(
        `${this.baseUrl}/monthly?page=${page}&limit=${limit}`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get all-time leaderboard
   * @param options - Pagination options
   */
  async getAllTime(options: LeaderboardOptions = {}): Promise<LeaderboardResponse['data']> {
    try {
      const { page = 1, limit = 50 } = options;
      const response = await apiMethods.get<LeaderboardResponse>(
        `${this.baseUrl}/alltime?page=${page}&limit=${limit}`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get friends leaderboard (requires authentication)
   * @param limit - Maximum number of entries
   */
  async getFriends(limit: number = 50): Promise<LeaderboardResponse['data']> {
    try {
      const response = await apiMethods.get<LeaderboardResponse>(
        `${this.baseUrl}/friends?limit=${limit}`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get current user's rank across all leaderboards (requires authentication)
   */
  async getMyRanks(): Promise<UserRanksResponse['data']> {
    try {
      const response = await apiMethods.get<UserRanksResponse>(
        `${this.baseUrl}/me`
      );
      return response.data;
    } catch (error) {
      const apiError = parseApiError(error);
      throw apiError;
    }
  }

  /**
   * Get leaderboard by period type
   * @param period - The leaderboard period (daily, weekly, monthly, allTime)
   * @param options - Pagination options
   */
  async getByPeriod(
    period: LeaderboardPeriod | 'friends',
    options: LeaderboardOptions = {}
  ): Promise<LeaderboardResponse['data']> {
    switch (period) {
      case 'daily':
        return this.getDaily(options);
      case 'weekly':
        return this.getWeekly(options);
      case 'monthly':
        return this.getMonthly(options);
      case 'allTime':
        return this.getAllTime(options);
      case 'friends':
        return this.getFriends(options.limit || 50);
      default:
        return this.getAllTime(options);
    }
  }

  /**
   * Fetch and update store with leaderboard data
   * Utility method to simplify component usage
   * @param period - The leaderboard period
   * @param options - Pagination options
   */
  async fetchLeaderboard(
    period: LeaderboardPeriod | 'friends',
    options: LeaderboardOptions = {}
  ): Promise<{
    entries: LeaderboardEntry[];
    userRank: number | null;
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }> {
    const data = await this.getByPeriod(period, options);
    return {
      entries: data.entries,
      userRank: data.userRank,
      pagination: data.pagination,
    };
  }

  /**
   * Refresh all leaderboards
   * Fetches updated data for all periods
   */
  async refreshAll(): Promise<{
    daily: LeaderboardResponse['data'];
    weekly: LeaderboardResponse['data'];
    monthly: LeaderboardResponse['data'];
    allTime: LeaderboardResponse['data'];
  }> {
    const [daily, weekly, monthly, allTime] = await Promise.all([
      this.getDaily(),
      this.getWeekly(),
      this.getMonthly(),
      this.getAllTime(),
    ]);

    return { daily, weekly, monthly, allTime };
  }

  /**
   * Map API period string to frontend LeaderboardPeriod type
   */
  mapPeriodFromApi(apiPeriod: string): LeaderboardPeriod | 'friends' {
    const periodMap: Record<string, LeaderboardPeriod | 'friends'> = {
      daily: 'daily',
      weekly: 'weekly',
      monthly: 'monthly',
      allTime: 'allTime',
      all_time: 'allTime',
      alltime: 'allTime',
      friends: 'friends',
    };
    return periodMap[apiPeriod] || 'allTime';
  }
}

// Export singleton instance
const leaderboardService = new LeaderboardService();
export default leaderboardService;

// Export class for testing
export { LeaderboardService };