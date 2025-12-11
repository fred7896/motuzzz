/**
 * Utility helper functions for the Wordle Multiplayer app
 */

// ===== STRING HELPERS =====

/**
 * Capitalize first letter of string
 */
export const capitalize = (str: string): string => {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
};

/**
 * Truncate string to specified length
 */
export const truncate = (str: string, length: number, suffix = '...'): string => {
  if (!str || str.length <= length) return str;
  return str.slice(0, length - suffix.length) + suffix;
};

/**
 * Generate a random alphanumeric string
 */
export const generateRandomString = (length: number = 8): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Generate game invite code
 */
export const generateInviteCode = (): string => {
  return generateRandomString(6).toUpperCase();
};

// ===== DATE & TIME HELPERS =====

/**
 * Format date to locale string
 */
export const formatDate = (date: string | Date, locale = 'en-US'): string => {
  const d = new Date(date);
  return d.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Format time to locale string
 */
export const formatTime = (date: string | Date, locale = 'en-US'): string => {
  const d = new Date(date);
  return d.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Format date and time
 */
export const formatDateTime = (date: string | Date, locale = 'en-US'): string => {
  return `${formatDate(date, locale)} ${formatTime(date, locale)}`;
};

/**
 * Get relative time string (e.g., "2 hours ago")
 */
export const getRelativeTime = (date: string | Date): string => {
  const now = new Date();
  const then = new Date(date);
  const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (diffInSeconds < 60) return 'just now';
  if (diffInSeconds < 3600) {
    const mins = Math.floor(diffInSeconds / 60);
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  }
  if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  }
  return formatDate(date);
};

/**
 * Format seconds to MM:SS
 */
export const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

/**
 * Format milliseconds to readable duration
 */
export const formatMilliseconds = (ms: number): string => {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);

  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
};

// ===== NUMBER HELPERS =====

/**
 * Format number with comma separators
 */
export const formatNumber = (num: number | undefined | null): string => {
  if (num === undefined || num === null) return '0';
  return num.toLocaleString();
};

/**
 * Calculate percentage
 */
export const calculatePercentage = (value: number, total: number): number => {
  if (total === 0) return 0;
  return Math.round((value / total) * 100);
};

/**
 * Format percentage string
 */
export const formatPercentage = (value: number, total: number): string => {
  return `${calculatePercentage(value, total)}%`;
};

/**
 * Clamp number between min and max
 */
export const clamp = (num: number, min: number, max: number): number => {
  return Math.min(Math.max(num, min), max);
};

// ===== GAME HELPERS =====

/**
 * Check if word is valid (5 letters, only alphabetic)
 */
export const isValidWord = (word: string, length: number = 5): boolean => {
  if (!word || word.length !== length) return false;
  return /^[A-Za-z]+$/.test(word);
};

/**
 * Compare guess with target word and return letter states
 */
export const evaluateGuess = (
  guess: string,
  target: string
): Array<'correct' | 'present' | 'absent'> => {
  const guessUpper = guess.toUpperCase();
  const targetUpper = target.toUpperCase();
  const result: Array<'correct' | 'present' | 'absent'> = [];
  const targetLetters = targetUpper.split('');
  const used: boolean[] = new Array(targetUpper.length).fill(false);

  // First pass: mark correct letters
  for (let i = 0; i < guessUpper.length; i++) {
    if (guessUpper[i] === targetUpper[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  // Second pass: mark present/absent letters
  for (let i = 0; i < guessUpper.length; i++) {
    if (result[i]) continue;

    const letterIndex = targetLetters.findIndex(
      (letter, idx) => letter === guessUpper[i] && !used[idx]
    );

    if (letterIndex !== -1) {
      result[i] = 'present';
      used[letterIndex] = true;
    } else {
      result[i] = 'absent';
    }
  }

  return result;
};

/**
 * Generate share result text (emoji grid)
 */
export const generateShareText = (
  attempts: Array<Array<'correct' | 'present' | 'absent'>>,
  gameNumber?: number,
  won?: boolean,
  maxAttempts: number = 6
): string => {
  const emojiMap = {
    correct: '🟩',
    present: '🟨',
    absent: '⬛',
  };

  const header = `Wordle Multiplayer ${gameNumber ? `#${gameNumber}` : ''} ${
    won ? attempts.length : 'X'
  }/${maxAttempts}`;

  const grid = attempts
    .map((attempt) => attempt.map((state) => emojiMap[state]).join(''))
    .join('\n');

  return `${header}\n\n${grid}`;
};

/**
 * Copy text to clipboard
 */
export const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    console.error('Failed to copy to clipboard:', error);
    return false;
  }
};

// ===== VALIDATION HELPERS =====

/**
 * Validate email format
 */
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

/**
 * Validate password strength
 */
export const validatePassword = (password: string): {
  isValid: boolean;
  errors: string[];
} => {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Validate username
 */
export const isValidUsername = (username: string): boolean => {
  // 3-20 characters, alphanumeric and underscores only
  const usernameRegex = /^[a-zA-Z0-9_]{3,20}$/;
  return usernameRegex.test(username);
};

// ===== STORAGE HELPERS =====

/**
 * Safely get item from localStorage
 */
export const getStorageItem = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
};

/**
 * Safely set item in localStorage
 */
export const setStorageItem = <T>(key: string, value: T): boolean => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

/**
 * Remove item from localStorage
 */
export const removeStorageItem = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore errors
  }
};

// ===== MISC HELPERS =====

/**
 * Debounce function
 */
export const debounce = <T extends (...args: Parameters<T>) => void>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

/**
 * Throttle function
 */
export const throttle = <T extends (...args: Parameters<T>) => void>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};

/**
 * Sleep/delay function
 */
export const sleep = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Check if running in browser
 */
export const isBrowser = (): boolean => {
  return typeof window !== 'undefined';
};

/**
 * Check if on mobile device
 */
export const isMobile = (): boolean => {
  if (!isBrowser()) return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  );
};

/**
 * Get ordinal suffix for number (1st, 2nd, 3rd, etc.)
 */
export const getOrdinalSuffix = (n: number): string => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/**
 * Generate avatar initials from username
 */
export const getInitials = (name: string): string => {
  if (!name) return '?';
  const parts = name.split(' ');
  if (parts.length === 1) {
    return name.slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

/**
 * Generate random color for avatar
 */
export const getAvatarColor = (name: string | undefined | null): string => {
  const colors = [
    '#6aaa64', // green
    '#c9b458', // yellow
    '#787c7e', // gray
    '#85c0f9', // blue
    '#f5793a', // orange
    '#a95aa1', // purple
    '#85d4e3', // cyan
    '#f2b134', // gold
  ];
  
  if (!name) {
    return colors[0]; // Default to green for undefined/null names
  }
  
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return colors[Math.abs(hash) % colors.length];
};