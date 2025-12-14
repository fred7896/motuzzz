import { io, Socket } from 'socket.io-client';
import { tokenStorage } from './api';

// Socket URL configuration
const SOCKET_URL = window.APP_CONFIG.VITE_SOCKET_URL || 'http://localhost:3000';

// Socket event types
export enum SocketEvents {
  // Connection events
  CONNECT = 'connect',
  DISCONNECT = 'disconnect',
  CONNECT_ERROR = 'connect_error',

  // Game events (must match backend event names)
  JOIN_GAME = 'join_game',
  LEAVE_GAME = 'leave_game',
  GAME_STATE = 'game:state',
  GAME_UPDATE = 'game:update',
  GAME_START = 'start_game',
  GAME_STARTING = 'game_starting',
  GAME_STARTED = 'game_started',
  GAME_END = 'game:end',
  SUBMIT_GUESS = 'submit_guess',
  GUESS_RESULT = 'game:guess_result',
  PLAYER_JOINED = 'player_joined',
  PLAYER_LEFT = 'player_left',
  PLAYER_PROGRESS = 'player_progress',
  PLAYER_ELIMINATED = 'player_eliminated',
  PLAYER_STATUS_CHANGED = 'player_status_changed',
  GAME_FINISHED = 'game_finished',

  // Chat events
  SEND_MESSAGE = 'chat:send',
  RECEIVE_MESSAGE = 'chat:message',
  CHAT_HISTORY = 'chat:history',

  // Lobby events
  JOIN_LOBBY = 'lobby:join',
  LEAVE_LOBBY = 'lobby:leave',
  LOBBY_UPDATE = 'lobby:update',
  AVAILABLE_GAMES = 'lobby:games',

  // User events
  USER_STATUS = 'user:status',
  USER_ONLINE = 'user:online',
  USER_OFFLINE = 'user:offline',

  // Achievement events
  ACHIEVEMENTS_UNLOCKED = 'achievements_unlocked',

  // Error events
  ERROR = 'error',
}

// Socket instance
let socket: Socket | null = null;

// Socket connection options
const socketOptions = {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  reconnectionDelayMax: 5000,
  timeout: 10000,
  transports: ['websocket', 'polling'],
};

// Initialize socket connection
export const initSocket = (): Socket => {
  if (socket?.connected) {
    return socket;
  }

  const token = tokenStorage.getAccessToken();

  socket = io(SOCKET_URL, {
    ...socketOptions,
    auth: {
      token,
    },
  });

  // Connection event handlers
  socket.on(SocketEvents.CONNECT, () => {
    console.log('[Socket] Connected:', socket?.id);
  });

  socket.on(SocketEvents.DISCONNECT, (reason) => {
    console.log('[Socket] Disconnected:', reason);
  });

  socket.on(SocketEvents.CONNECT_ERROR, (error) => {
    console.error('[Socket] Connection error:', error.message);
    
    // If authentication error, try to refresh token
    if (error.message === 'Authentication error') {
      // Handle auth error - could trigger token refresh here
      console.log('[Socket] Authentication failed, please login again');
    }
  });

  socket.on(SocketEvents.ERROR, (error) => {
    console.error('[Socket] Error:', error);
  });

  return socket;
};

// Connect socket
export const connectSocket = (): void => {
  if (!socket) {
    socket = initSocket();
  }
  
  if (!socket.connected) {
    socket.connect();
  }
};

// Disconnect socket
export const disconnectSocket = (): void => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Get socket instance
export const getSocket = (): Socket | null => {
  return socket;
};

// Update socket auth token (after token refresh)
export const updateSocketAuth = (token: string): void => {
  if (socket) {
    socket.auth = { token };
    
    // Reconnect with new token if currently connected
    if (socket.connected) {
      socket.disconnect();
      socket.connect();
    }
  }
};

// Emit with acknowledgment and timeout
export const emitWithAck = <T>(
  event: string,
  data?: unknown,
  timeout: number = 5000
): Promise<T> => {
  return new Promise((resolve, reject) => {
    if (!socket?.connected) {
      reject(new Error('Socket not connected'));
      return;
    }

    const timer = setTimeout(() => {
      reject(new Error('Socket request timeout'));
    }, timeout);

    socket.emit(event, data, (response: T) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
};

// Type-safe event emitter
export const socketEmit = {
  // Game events
  joinGame: (gameId: string) => {
    socket?.emit(SocketEvents.JOIN_GAME, { gameId });
  },

  leaveGame: (gameId: string) => {
    socket?.emit(SocketEvents.LEAVE_GAME, { gameId });
  },

  submitGuess: (gameId: string, guess: string, callback?: (response: any) => void) => {
    console.log('[SocketService] submitGuess called', { gameId, guess, socketConnected: socket?.connected, socketId: socket?.id });
    
    // Auto-reconnect if socket is null or disconnected
    if (!socket || !socket.connected) {
      console.warn('[SocketService] Socket disconnected, attempting to reconnect...');
      connectSocket();
      
      // Wait a brief moment for connection
      setTimeout(() => {
        if (socket && socket.connected) {
          console.log('[SocketService] Reconnected successfully, emitting submit_guess');
          if (callback) {
            socket.emit(SocketEvents.SUBMIT_GUESS, { gameId, guess }, (response: any) => {
              console.log('[SocketService] submitGuess callback received', response);
              callback(response);
            });
          } else {
            socket.emit(SocketEvents.SUBMIT_GUESS, { gameId, guess });
          }
        } else {
          console.error('[SocketService] Failed to reconnect socket');
          if (callback) callback({ success: false, error: 'Socket connection failed' });
        }
      }, 1000);
      return;
    }

    if (callback) {
      socket.emit(SocketEvents.SUBMIT_GUESS, { gameId, guess }, (response: any) => {
        console.log('[SocketService] submitGuess callback received', response);
        callback(response);
      });
    } else {
      socket.emit(SocketEvents.SUBMIT_GUESS, { gameId, guess });
    }
  },

  // Chat events
  sendMessage: (gameId: string, message: string) => {
    socket?.emit(SocketEvents.SEND_MESSAGE, { gameId, message });
  },

  // Lobby events
  joinLobby: () => {
    socket?.emit(SocketEvents.JOIN_LOBBY);
  },

  leaveLobby: () => {
    socket?.emit(SocketEvents.LEAVE_LOBBY);
  },
};

// Type-safe event listener with cleanup
export const socketOn = <T>(
  event: SocketEvents | string,
  callback: (data: T) => void
): (() => void) => {
  if (!socket) {
    console.warn('[Socket] Cannot add listener, socket not initialized');
    return () => {};
  }

  socket.on(event, callback);

  // Return cleanup function
  return () => {
    socket?.off(event, callback);
  };
};

// Remove specific listener
export const socketOff = (event: SocketEvents | string, callback?: (...args: unknown[]) => void): void => {
  if (callback) {
    socket?.off(event, callback);
  } else {
    socket?.off(event);
  }
};

// Check if socket is connected
export const isSocketConnected = (): boolean => {
  return socket?.connected ?? false;
};

export default {
  initSocket,
  connectSocket,
  disconnectSocket,
  getSocket,
  updateSocketAuth,
  emitWithAck,
  socketEmit,
  socketOn,
  socketOff,
  isSocketConnected,
  SocketEvents,
};