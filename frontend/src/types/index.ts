// ===================================
// WORDLE MULTIPLAYER - TYPE DEFINITIONS
// ===================================

// ===== USER TYPES =====

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
  stats: UserStats;
  eloRating?: number;
}

export interface UserStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  maxStreak: number;
  averageAttempts: number;
  averageTime: number;
  winRate: number;
}

export interface UserProfile extends User {
  achievements: Achievement[];
  recentGames: GameResult[];
}

// ===== AUTH TYPES =====

export interface LoginCredentials {
  emailOrUsername: string;
  password: string;
}

export interface RegisterCredentials {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export interface TokenPayload {
  userId: string;
  email: string;
  exp: number;
  iat: number;
}

// ===== GAME TYPES =====

export type GameMode = 'daily' | 'practice' | 'multiplayer' | 'private';
export type TileState = 'empty' | 'filled' | 'correct' | 'present' | 'absent';
export type KeyState = 'unused' | 'correct' | 'present' | 'absent';

export enum GameStatus {
  WAITING = 'waiting',
  ACTIVE = 'in_progress',
  FINISHED = 'completed',
  CANCELLED = 'cancelled',
}

export interface Game {
  id: string;
  mode: GameMode;
  status: GameStatus;
  wordLength: number;
  maxAttempts: number;
  createdAt: string;
  startedAt?: string;
  endedAt?: string;
  hostId?: string;
  players: GamePlayer[];
  settings: GameSettings;
  word?: string; // Final word shown after game ends
  rankings?: Ranking[]; // Rankings when game finishes
}

export interface Ranking {
  userId: string;
  username: string;
  found: boolean;
  attempts: number;
  score: number;
  completionTime?: number; // in seconds
}

export interface GameSettings {
  wordLength: number;
  maxAttempts: number;
  timeLimit?: number; // in seconds
  isPrivate: boolean;
  allowSpectators: boolean;
}

export interface GamePlayer {
  id: string;
  oderId: string;
  username: string;
  avatar?: string;
  status: PlayerStatus;
  attempts: Attempt[];
  solvedAt?: string;
  isHost: boolean;
}

// Player type for PlayersList component
export interface Player {
  id: string;
  oderId?: string;
  username: string;
  nickname?: string | null;
  avatarUrl?: string;
  avatar?: string;
  found: boolean;
  attempts?: number;
  time?: number;
  status?: PlayerStatus;
  isOnline?: boolean;
}

export type PlayerStatus = 'waiting' | 'playing' | 'won' | 'lost' | 'disconnected';

export interface Attempt {
  word: string;
  result: LetterResult[];
  timestamp: string;
}

export interface LetterResult {
  letter: string;
  state: TileState;
  position: number;
}

export interface GameResult {
  gameId: string;
  mode: GameMode;
  won: boolean;
  attempts: number;
  time: number; // in seconds
  word: string;
  playedAt: string;
}

// ===== GRID & KEYBOARD TYPES =====

export interface GridState {
  rows: TileRow[];
  currentRow: number;
  currentTile: number;
}

export interface TileRow {
  tiles: Tile[];
  submitted: boolean;
}

export interface Tile {
  letter: string;
  state: TileState;
  isAnimating: boolean;
}

export interface KeyboardState {
  keys: Record<string, KeyState>;
}

// ===== PARTICIPATION TYPES =====

export interface GameParticipation {
  id: string;
  oderId: string;
  gameId: string;
  attempts: Attempt[];
  startedAt: string;
  completedAt?: string;
  won: boolean;
  timeTaken?: number;
}

// ===== LEADERBOARD TYPES =====

export type LeaderboardPeriod = 'daily' | 'weekly' | 'monthly' | 'allTime';

export interface LeaderboardEntry {
  rank: number;
  user: Pick<User, 'id' | 'username' | 'avatar'>;
  score: number;
  eloRating: number;
  gamesPlayed: number;
  gamesWon: number;
  winRate: number;
  averageAttempts: number;
}

export interface Leaderboard {
  period: LeaderboardPeriod;
  entries: LeaderboardEntry[];
  userRank?: number;
  updatedAt: string;
}

// ===== CHAT TYPES =====

export interface ChatMessage {
  id: string;
  gameId: string;
  userId: string;
  username: string;
  avatar?: string;
  content: string;
  timestamp: string;
  type: MessageType;
}

export type MessageType = 'text' | 'system' | 'emoji';

// ===== ACHIEVEMENT TYPES =====

export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: AchievementCategory;
  unlockedAt?: string;
  progress?: number;
  maxProgress?: number;
}

export type AchievementCategory = 
  | 'games'
  | 'wins'
  | 'streaks'
  | 'speed'
  | 'social'
  | 'special';

// ===== FRIENDSHIP TYPES =====

export interface Friendship {
  id: string;
  oderId: string;
  friendId: string;
  friend: Pick<User, 'id' | 'username' | 'avatar'>;
  status: FriendshipStatus;
  createdAt: string;
}

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected';

// Friend data received from API
export interface Friend {
  id: string;
  friendshipId: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  status: FriendshipStatus;
  createdAt: string;
}

// Friend request data
export interface FriendRequest {
  id: string;
  friendshipId: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  createdAt: string;
  direction: 'incoming' | 'outgoing';
}

// Friend requests response
export interface FriendRequestsResponse {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

// User search result for adding friends
export interface UserSearchResult {
  id: string;
  username: string;
  avatarUrl: string | null;
  eloRating: number;
  friendshipStatus: FriendshipStatus | null;
}

// Friend counts for badges/notifications
export interface FriendCounts {
  friendsCount: number;
  pendingRequestsCount: number;
}

// ===== NOTIFICATION TYPES =====

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  data?: Record<string, unknown>;
  createdAt: string;
}

export type NotificationType = 
  | 'game_invite'
  | 'friend_request'
  | 'achievement_unlocked'
  | 'game_result'
  | 'system';

// ===== UI TYPES =====

export type ThemeMode = 'light' | 'dark' | 'system';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ModalState {
  isOpen: boolean;
  type: ModalType | null;
  data?: Record<string, unknown>;
}

export type ModalType = 
  | 'settings'
  | 'statistics'
  | 'help'
  | 'share'
  | 'gameOver'
  | 'createGame'
  | 'joinGame';

// ===== API RESPONSE TYPES =====

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Record<string, string[]>;
}

// ===== SOCKET EVENT PAYLOADS =====

export interface GameJoinPayload {
  gameId: string;
}

export interface GuessSubmitPayload {
  gameId: string;
  guess: string;
}

export interface GuessResultPayload {
  gameId: string;
  playerId: string;
  attempt: Attempt;
  gameStatus: GameStatus;
}

export interface PlayerProgressPayload {
  gameId: string;
  playerId: string;
  attemptCount: number;
}

export interface ChatMessagePayload {
  gameId: string;
  message: ChatMessage;
}

export interface GameStatePayload {
  game: Game;
  participation?: GameParticipation;
}

// ===== UTILITY TYPES =====

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Nullable<T> = T | null;

export type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};