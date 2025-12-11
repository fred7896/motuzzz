import { useEffect, useCallback, useRef } from 'react';
import { Socket } from 'socket.io-client';
import {
  initSocket,
  connectSocket,
  disconnectSocket,
  getSocket,
  socketOn,
  socketOff,
  socketEmit,
  isSocketConnected,
  SocketEvents,
} from '@/services/socket';
import { useAuthStore } from '@/store/authStore';

/**
 * Custom hook for socket.io connection management
 */
export const useSocket = () => {
  const socketRef = useRef<Socket | null>(null);
  const { isAuthenticated } = useAuthStore();

  // Initialize socket on mount
  useEffect(() => {
    if (isAuthenticated) {
      socketRef.current = initSocket();
      connectSocket();
    }

    // Do NOT disconnect on unmount to persist connection across pages
    // The socket service handles singleton connection
    return () => {
      // Optional: remove listeners but keep connection
    };
  }, [isAuthenticated]);

  /**
   * Subscribe to socket event
   */
  const subscribe = useCallback(
    <T>(event: SocketEvents | string, callback: (data: T) => void): (() => void) => {
      return socketOn<T>(event, callback);
    },
    []
  );

  /**
   * Unsubscribe from socket event
   */
  const unsubscribe = useCallback(
    (event: SocketEvents | string, callback?: (...args: unknown[]) => void) => {
      socketOff(event, callback);
    },
    []
  );

  /**
   * Emit socket event
   */
  const emit = useCallback(
    (event: string, data?: unknown) => {
      const socket = getSocket();
      if (socket?.connected) {
        socket.emit(event, data);
      } else {
        console.warn('[useSocket] Cannot emit, socket not connected');
      }
    },
    []
  );

  /**
   * Emit with acknowledgment
   */
  const emitAsync = useCallback(
    <T>(event: string, data?: unknown, timeout: number = 5000): Promise<T> => {
      return new Promise((resolve, reject) => {
        const socket = getSocket();
        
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
    },
    []
  );

  return {
    // Connection state
    isConnected: isSocketConnected(),
    socket: getSocket(),
    
    // Methods
    connect: connectSocket,
    disconnect: disconnectSocket,
    subscribe,
    unsubscribe,
    emit,
    emitAsync,
    
    // Typed emitters
    ...socketEmit,
    
    // Events enum
    SocketEvents,
  };
};

/**
 * Hook for subscribing to specific socket event
 */
export const useSocketEvent = <T>(
  event: SocketEvents | string,
  callback: (data: T) => void,
  deps: React.DependencyList = []
) => {
  const callbackRef = useRef(callback);
  const { isAuthenticated } = useAuthStore();
  callbackRef.current = callback;

  useEffect(() => {
    // Wait for socket to be initialized
    const socket = getSocket();
    if (!socket) {
      return;
    }

    const handler = (data: T) => {
      callbackRef.current(data);
    };

    const unsubscribe = socketOn<T>(event, handler);

    return () => {
      unsubscribe();
    };
  }, [event, isAuthenticated, ...deps]);
};

/**
 * Hook for socket connection status
 */
export const useSocketConnection = () => {
  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      connectSocket();
    }

    return () => {
      disconnectSocket();
    };
  }, [isAuthenticated]);

  return {
    isConnected: isSocketConnected(),
    connect: connectSocket,
    disconnect: disconnectSocket,
  };
};

export default useSocket;