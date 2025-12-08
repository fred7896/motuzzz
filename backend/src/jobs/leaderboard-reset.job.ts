import cron from 'node-cron';
import leaderboardService from '../services/leaderboard.service';
import { LeaderboardType } from '../entities/Leaderboard.entity';
import { logger } from '../utils/logger';

// ==========================================
// LEADERBOARD RESET CRON JOBS
// ==========================================

/**
 * Cron schedule expressions:
 * - Daily reset: Every day at 00:00 UTC
 * - Weekly reset: Every Monday at 00:00 UTC
 * - Monthly reset: First day of each month at 00:00 UTC
 * - Cleanup: Every day at 03:00 UTC
 */
const CRON_SCHEDULES = {
  DAILY_RESET: '0 0 * * *',      // Every day at midnight UTC
  WEEKLY_RESET: '0 0 * * 1',     // Every Monday at midnight UTC
  MONTHLY_RESET: '0 0 1 * *',    // First day of month at midnight UTC
  CLEANUP: '0 3 * * *',          // Every day at 3 AM UTC
};

/**
 * Track running jobs to prevent overlaps
 */
let isResetting = {
  daily: false,
  weekly: false,
  monthly: false,
  cleanup: false,
};

/**
 * Daily leaderboard reset job
 * Runs every day at midnight UTC
 * Creates entries for the new day
 */
const dailyResetJob = cron.schedule(
  CRON_SCHEDULES.DAILY_RESET,
  async () => {
    if (isResetting.daily) {
      logger.warn('Daily reset already in progress, skipping');
      return;
    }

    isResetting.daily = true;
    logger.info('Starting daily leaderboard reset');

    try {
      await leaderboardService.resetLeaderboard(LeaderboardType.DAILY);
      logger.info('Daily leaderboard reset completed successfully');
    } catch (error) {
      logger.error('Daily leaderboard reset failed', { error });
    } finally {
      isResetting.daily = false;
    }
  },
  {
    scheduled: false, // Don't start automatically
    timezone: 'UTC',
  }
);

/**
 * Weekly leaderboard reset job
 * Runs every Monday at midnight UTC
 * Creates entries for the new week
 */
const weeklyResetJob = cron.schedule(
  CRON_SCHEDULES.WEEKLY_RESET,
  async () => {
    if (isResetting.weekly) {
      logger.warn('Weekly reset already in progress, skipping');
      return;
    }

    isResetting.weekly = true;
    logger.info('Starting weekly leaderboard reset');

    try {
      await leaderboardService.resetLeaderboard(LeaderboardType.WEEKLY);
      logger.info('Weekly leaderboard reset completed successfully');
    } catch (error) {
      logger.error('Weekly leaderboard reset failed', { error });
    } finally {
      isResetting.weekly = false;
    }
  },
  {
    scheduled: false,
    timezone: 'UTC',
  }
);

/**
 * Monthly leaderboard reset job
 * Runs on the first day of each month at midnight UTC
 * Creates entries for the new month
 */
const monthlyResetJob = cron.schedule(
  CRON_SCHEDULES.MONTHLY_RESET,
  async () => {
    if (isResetting.monthly) {
      logger.warn('Monthly reset already in progress, skipping');
      return;
    }

    isResetting.monthly = true;
    logger.info('Starting monthly leaderboard reset');

    try {
      await leaderboardService.resetLeaderboard(LeaderboardType.MONTHLY);
      logger.info('Monthly leaderboard reset completed successfully');
    } catch (error) {
      logger.error('Monthly leaderboard reset failed', { error });
    } finally {
      isResetting.monthly = false;
    }
  },
  {
    scheduled: false,
    timezone: 'UTC',
  }
);

/**
 * Cleanup job for old leaderboard entries
 * Runs daily at 3 AM UTC
 * Removes entries older than retention period
 */
const cleanupJob = cron.schedule(
  CRON_SCHEDULES.CLEANUP,
  async () => {
    if (isResetting.cleanup) {
      logger.warn('Cleanup already in progress, skipping');
      return;
    }

    isResetting.cleanup = true;
    logger.info('Starting leaderboard cleanup');

    try {
      await leaderboardService.cleanOldEntries();
      logger.info('Leaderboard cleanup completed successfully');
    } catch (error) {
      logger.error('Leaderboard cleanup failed', { error });
    } finally {
      isResetting.cleanup = false;
    }
  },
  {
    scheduled: false,
    timezone: 'UTC',
  }
);

/**
 * LeaderboardResetJobs - Manager for all leaderboard cron jobs
 */
class LeaderboardResetJobs {
  private isRunning = false;

  /**
   * Start all leaderboard reset cron jobs
   */
  start(): void {
    if (this.isRunning) {
      logger.warn('Leaderboard reset jobs already running');
      return;
    }

    dailyResetJob.start();
    weeklyResetJob.start();
    monthlyResetJob.start();
    cleanupJob.start();

    this.isRunning = true;
    logger.info('Leaderboard reset jobs started', {
      schedules: CRON_SCHEDULES,
    });
  }

  /**
   * Stop all leaderboard reset cron jobs
   */
  stop(): void {
    if (!this.isRunning) {
      logger.warn('Leaderboard reset jobs not running');
      return;
    }

    dailyResetJob.stop();
    weeklyResetJob.stop();
    monthlyResetJob.stop();
    cleanupJob.stop();

    this.isRunning = false;
    logger.info('Leaderboard reset jobs stopped');
  }

  /**
   * Check if jobs are running
   */
  isActive(): boolean {
    return this.isRunning;
  }

  /**
   * Manually trigger a specific reset (useful for testing or admin actions)
   * @param type - Type of leaderboard to reset
   */
  async triggerReset(type: 'daily' | 'weekly' | 'monthly' | 'cleanup'): Promise<void> {
    logger.info(`Manually triggering ${type} reset`);

    switch (type) {
      case 'daily':
        await leaderboardService.resetLeaderboard(LeaderboardType.DAILY);
        break;
      case 'weekly':
        await leaderboardService.resetLeaderboard(LeaderboardType.WEEKLY);
        break;
      case 'monthly':
        await leaderboardService.resetLeaderboard(LeaderboardType.MONTHLY);
        break;
      case 'cleanup':
        await leaderboardService.cleanOldEntries();
        break;
    }

    logger.info(`Manual ${type} reset completed`);
  }

  /**
   * Get the next scheduled run time for a job type
   * @param type - Type of job to check
   */
  getNextRunTime(type: 'daily' | 'weekly' | 'monthly' | 'cleanup'): Date | null {
    const scheduleMap: Record<string, string> = {
      daily: CRON_SCHEDULES.DAILY_RESET,
      weekly: CRON_SCHEDULES.WEEKLY_RESET,
      monthly: CRON_SCHEDULES.MONTHLY_RESET,
      cleanup: CRON_SCHEDULES.CLEANUP,
    };

    try {
      const schedule = scheduleMap[type];
      // Parse cron expression to get next run time
      const interval = cron.validate(schedule);
      if (!interval) return null;
      
      // Calculate next run based on schedule
      return this.calculateNextRun(schedule);
    } catch (error) {
      logger.error('Error calculating next run time', { type, error });
      return null;
    }
  }

  /**
   * Calculate next run time from cron expression
   */
  private calculateNextRun(cronExpression: string): Date {
    const now = new Date();
    const [minute, hour, dayOfMonth, month, dayOfWeek] = cronExpression.split(' ').map((v) => 
      v === '*' ? null : parseInt(v, 10)
    );

    const next = new Date(now);
    next.setUTCSeconds(0);
    next.setUTCMilliseconds(0);

    // Set time
    if (minute !== null) next.setUTCMinutes(minute);
    if (hour !== null) next.setUTCHours(hour);

    // Handle day of week (Monday = 1)
    if (dayOfWeek !== null) {
      const currentDay = next.getUTCDay();
      const daysUntilTarget = (dayOfWeek - currentDay + 7) % 7 || 7;
      next.setUTCDate(next.getUTCDate() + daysUntilTarget);
    }

    // Handle day of month
    if (dayOfMonth !== null) {
      next.setUTCDate(dayOfMonth);
      if (next <= now) {
        next.setUTCMonth(next.getUTCMonth() + 1);
      }
    }

    // If the calculated time is in the past, move to next occurrence
    if (next <= now) {
      if (dayOfMonth !== null) {
        next.setUTCMonth(next.getUTCMonth() + 1);
      } else if (dayOfWeek !== null) {
        next.setUTCDate(next.getUTCDate() + 7);
      } else {
        next.setUTCDate(next.getUTCDate() + 1);
      }
    }

    return next;
  }

  /**
   * Get status of all jobs
   */
  getStatus(): {
    isRunning: boolean;
    jobs: {
      daily: { isResetting: boolean; nextRun: Date | null };
      weekly: { isResetting: boolean; nextRun: Date | null };
      monthly: { isResetting: boolean; nextRun: Date | null };
      cleanup: { isResetting: boolean; nextRun: Date | null };
    };
  } {
    return {
      isRunning: this.isRunning,
      jobs: {
        daily: {
          isResetting: isResetting.daily,
          nextRun: this.getNextRunTime('daily'),
        },
        weekly: {
          isResetting: isResetting.weekly,
          nextRun: this.getNextRunTime('weekly'),
        },
        monthly: {
          isResetting: isResetting.monthly,
          nextRun: this.getNextRunTime('monthly'),
        },
        cleanup: {
          isResetting: isResetting.cleanup,
          nextRun: this.getNextRunTime('cleanup'),
        },
      },
    };
  }
}

// Export singleton instance
export default new LeaderboardResetJobs();

// Export class for testing
export { LeaderboardResetJobs };