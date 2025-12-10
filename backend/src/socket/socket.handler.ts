/**
 * Socket.io Handler
 * 
 * Gestionnaire principal des connexions WebSocket pour le Wordle multijoueur.
 * Gère l'authentification JWT via handshake, les connexions/déconnexions,
 * et délègue aux handlers spécialisés (game, chat).
 * 
 * @module socket/socket.handler
 */

import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { AppDataSource } from '../config/database';
import { User } from '../entities/User.entity';
import gameSocketHandler from './game.socket';
import chatSocketHandler from './chat.socket';
import cacheService from '../services/cache.service';
import { logger } from '../utils/logger';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Socket étendu avec les informations utilisateur
 * Après authentification, chaque socket contient une référence vers l'utilisateur
 */
export interface AuthSocket extends Socket {
  /** L'utilisateur authentifié attaché à cette connexion */
  user?: User;
}

/**
 * Payload décodé du token JWT
 */
interface JWTPayload {
  /** Identifiant unique de l'utilisateur */
  userId: string;
  /** Date d'expiration du token */
  exp?: number;
  /** Date d'émission du token */
  iat?: number;
}

/**
 * Événements émis par le serveur
 */
export interface ServerToClientEvents {
  // Événements de présence
  player_online: (data: { userId: string; username: string }) => void;
  player_offline: (data: { userId: string }) => void;
  
  // Événements de jeu
  player_joined: (data: { user: { id: string; username: string; avatarUrl: string | null } }) => void;
  player_left: (data: { userId: string; username: string }) => void;
  player_ready_update: (data: { userId: string; username: string }) => void;
  game_starting: (data: { countdown: number }) => void;
  game_started: (data: { startTime: string }) => void;
  player_progress: (data: {
    userId: string;
    username: string;
    attempts: number;
    found: boolean;
    currentWordIndex: number;
    lastGuessResult: Array<'correct' | 'present' | 'absent'>;
  }) => void;
  game_finished: (data: { rankings: any[]; word: string }) => void;
  
  // Événements de chat
  new_message: (data: {
    id: string;
    userId: string;
    username: string;
    avatarUrl: string | null;
    message: string;
    timestamp: string;
  }) => void;
  player_typing: (data: { userId: string; username: string }) => void;
  
  // Événements d'erreur
  error: (data: { message: string; code?: string }) => void;
}

/**
 * Événements reçus par le serveur
 */
export interface ClientToServerEvents {
  // Événements de jeu
  join_game: (data: { gameId: string }, callback: (response: any) => void) => void;
  leave_game: (data: { gameId: string }) => void;
  player_ready: (data: { gameId: string }, callback: (response: any) => void) => void;
  start_game: (data: { gameId: string }, callback: (response: any) => void) => void;
  submit_guess: (data: { gameId: string; guess: string }, callback: (response: any) => void) => void;
  get_game_players: (data: { gameId: string }, callback: (response: any) => void) => void;
  
  // Événements de chat
  send_message: (data: { gameId: string; message: string }, callback: (response: any) => void) => void;
  typing: (data: { gameId: string }) => void;
  get_messages: (data: { gameId: string; limit?: number }, callback: (response: any) => void) => void;
  
  // Événements de présence
  heartbeat: () => void;
}

// ==========================================
// Configuration
// ==========================================

/**
 * Configuration Socket.io
 */
const SOCKET_CONFIG = {
  /** Timeout pour les pings (60 secondes) */
  PING_TIMEOUT: 60000,
  /** Intervalle entre les pings (25 secondes) */
  PING_INTERVAL: 25000,
  /** Durée maximale pour la montée de connexion (10 secondes) */
  UPGRADE_TIMEOUT: 10000,
  /** Taille maximale d'un message HTTP (1MB) */
  MAX_HTTP_BUFFER_SIZE: 1e6,
};

// ==========================================
// Socket Handler Class
// ==========================================

/**
 * Gestionnaire principal Socket.io
 * 
 * Cette classe est un singleton qui gère :
 * - L'initialisation du serveur Socket.io
 * - L'authentification JWT via middleware
 * - La gestion des connexions/déconnexions
 * - La délégation aux handlers spécialisés
 * 
 * @example
 * ```typescript
 * import socketHandler from './socket/socket.handler';
 * 
 * // Initialiser avec le serveur HTTP
 * const io = socketHandler.initialize(httpServer);
 * 
 * // Récupérer l'instance Socket.io
 * const io = socketHandler.getIO();
 * 
 * // Émettre un événement à tous les clients d'une room
 * socketHandler.emitToRoom('game:123', 'game_started', { startTime: new Date() });
 * ```
 */
class SocketHandler {
  /** Instance Socket.io */
  private io: SocketIOServer | null = null;
  
  /** Map des connexions utilisateur (userId -> socketId[]) */
  private userConnections: Map<string, Set<string>> = new Map();

  /**
   * Initialise le serveur Socket.io
   * 
   * Configure :
   * - Les options CORS
   * - Le middleware d'authentification JWT
   * - Les gestionnaires de connexion/déconnexion
   * - Les handlers spécialisés (game, chat)
   * 
   * @param server - Le serveur HTTP Express
   * @returns L'instance Socket.io configurée
   */
  initialize(server: HTTPServer): SocketIOServer {
    logger.info('Initialisation du serveur Socket.io');

    // Créer l'instance Socket.io avec configuration
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
        methods: ['GET', 'POST'],
        credentials: true,
      },
      pingTimeout: SOCKET_CONFIG.PING_TIMEOUT,
      pingInterval: SOCKET_CONFIG.PING_INTERVAL,
      upgradeTimeout: SOCKET_CONFIG.UPGRADE_TIMEOUT,
      maxHttpBufferSize: SOCKET_CONFIG.MAX_HTTP_BUFFER_SIZE,
      transports: ['websocket', 'polling'],
    });

    // Configurer le middleware d'authentification
    this.setupAuthMiddleware();

    // Configurer les gestionnaires de connexion
    this.setupConnectionHandlers();

    logger.info('Serveur Socket.io initialisé avec succès');

    return this.io;
  }

  /**
   * Configure le middleware d'authentification JWT
   * 
   * Le token peut être fourni via :
   * - `socket.handshake.auth.token` (recommandé)
   * - `socket.handshake.headers.authorization` (Bearer token)
   * 
   * @private
   */
  private setupAuthMiddleware(): void {
    if (!this.io) {
      throw new Error('Socket.io non initialisé');
    }

    this.io.use(async (socket: AuthSocket, next) => {
      try {
        // Extraire le token JWT
        const token = this.extractToken(socket);

        if (!token) {
          logger.warn('Tentative de connexion sans token', { 
            socketId: socket.id,
            ip: socket.handshake.address 
          });
          return next(new Error('Authentication required'));
        }

        // Vérifier le secret JWT
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
          logger.error('JWT_SECRET non configuré');
          return next(new Error('Server configuration error'));
        }

        // Vérifier et décoder le token
        const decoded = jwt.verify(token, jwtSecret) as JWTPayload;

        if (!decoded.userId) {
          logger.warn('Token JWT invalide: userId manquant', { socketId: socket.id });
          return next(new Error('Invalid token'));
        }

        // Récupérer l'utilisateur depuis la base de données
        const userRepository = AppDataSource.getRepository(User);
        const user = await userRepository.findOne({ 
          where: { id: decoded.userId } 
        });

        if (!user) {
          logger.warn('Utilisateur non trouvé', { 
            userId: decoded.userId, 
            socketId: socket.id 
          });
          return next(new Error('User not found'));
        }

        // Attacher l'utilisateur au socket
        socket.user = user;

        logger.debug('Authentification Socket.io réussie', {
          userId: user.id,
          username: user.username,
          socketId: socket.id,
        });

        next();
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          logger.warn('Token JWT expiré', { socketId: socket.id });
          return next(new Error('Token expired'));
        }
        
        if (error instanceof jwt.JsonWebTokenError) {
          logger.warn('Token JWT invalide', { 
            socketId: socket.id, 
            error: (error as Error).message 
          });
          return next(new Error('Invalid token'));
        }

        logger.error('Erreur d\'authentification Socket.io', { 
          socketId: socket.id, 
          error 
        });
        next(new Error('Authentication failed'));
      }
    });
  }

  /**
   * Extrait le token JWT du handshake
   * 
   * @param socket - Le socket en cours de connexion
   * @returns Le token JWT ou null
   * @private
   */
  private extractToken(socket: Socket): string | null {
    // Priorité 1: auth.token
    if (socket.handshake.auth?.token) {
      return socket.handshake.auth.token;
    }

    // Priorité 2: Authorization header (Bearer token)
    const authHeader = socket.handshake.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      return authHeader.substring(7);
    }

    return null;
  }

  /**
   * Configure les gestionnaires de connexion/déconnexion
   * 
   * À la connexion :
   * - Ajoute le joueur aux joueurs en ligne
   * - Notifie les autres utilisateurs
   * - Délègue aux handlers spécialisés
   * 
   * À la déconnexion :
   * - Retire le joueur des joueurs en ligne
   * - Notifie les autres utilisateurs
   * 
   * @private
   */
  private setupConnectionHandlers(): void {
    if (!this.io) {
      throw new Error('Socket.io non initialisé');
    }

    this.io.on('connection', async (socket: AuthSocket) => {
      // L'utilisateur est garanti grâce au middleware d'auth
      const user = socket.user!;

      logger.info('Utilisateur connecté via WebSocket', {
        userId: user.id,
        username: user.username,
        socketId: socket.id,
      });

      // Tracker les connexions multiples (multi-onglets)
      this.trackConnection(user.id, socket.id);

      // Ajouter aux joueurs en ligne (si première connexion)
      const connectionCount = this.getConnectionCount(user.id);
      if (connectionCount === 1) {
        await cacheService.addOnlinePlayer(user.id);

        // Notifier les autres utilisateurs
        socket.broadcast.emit('player_online', {
          userId: user.id,
          username: user.username,
        });
      }

      // Gestionnaire de déconnexion
      socket.on('disconnect', async (reason) => {
        logger.info('Utilisateur déconnecté', {
          userId: user.id,
          username: user.username,
          socketId: socket.id,
          reason,
        });

        // Retirer le tracking
        this.untrackConnection(user.id, socket.id);

        // Si dernière connexion, marquer comme hors ligne
        if (this.getConnectionCount(user.id) === 0) {
          await cacheService.removeOnlinePlayer(user.id);

          // Notifier les autres utilisateurs
          socket.broadcast.emit('player_offline', {
            userId: user.id,
          });
        }
      });

      // Gestionnaire de heartbeat (keep-alive)
      socket.on('heartbeat', async () => {
        await cacheService.refreshPlayerOnline(user.id);
      });

      // Gestionnaire d'erreur
      socket.on('error', (error) => {
        logger.error('Erreur Socket.io', {
          userId: user.id,
          socketId: socket.id,
          error,
        });
      });

      // Déléguer aux handlers spécialisés
      // Note: À ce stade, socket.user est garanti d'exister grâce au middleware d'auth
      gameSocketHandler(this.io!, socket as any);
      chatSocketHandler(this.io!, socket as any);
    });
  }

  /**
   * Track une nouvelle connexion pour un utilisateur
   * 
   * @param userId - L'ID de l'utilisateur
   * @param socketId - L'ID du socket
   * @private
   */
  private trackConnection(userId: string, socketId: string): void {
    if (!this.userConnections.has(userId)) {
      this.userConnections.set(userId, new Set());
    }
    this.userConnections.get(userId)!.add(socketId);
  }

  /**
   * Retire le tracking d'une connexion
   * 
   * @param userId - L'ID de l'utilisateur
   * @param socketId - L'ID du socket
   * @private
   */
  private untrackConnection(userId: string, socketId: string): void {
    const connections = this.userConnections.get(userId);
    if (connections) {
      connections.delete(socketId);
      if (connections.size === 0) {
        this.userConnections.delete(userId);
      }
    }
  }

  /**
   * Obtient le nombre de connexions actives pour un utilisateur
   * 
   * @param userId - L'ID de l'utilisateur
   * @returns Le nombre de connexions
   */
  getConnectionCount(userId: string): number {
    return this.userConnections.get(userId)?.size ?? 0;
  }

  /**
   * Récupère l'instance Socket.io
   * 
   * @returns L'instance Socket.io
   * @throws Error si Socket.io n'est pas initialisé
   */
  getIO(): SocketIOServer {
    if (!this.io) {
      throw new Error('Socket.io non initialisé. Appelez initialize() d\'abord.');
    }
    return this.io;
  }

  /**
   * Émet un événement à tous les clients d'une room
   * 
   * @param room - Le nom de la room
   * @param event - Le nom de l'événement
   * @param data - Les données à envoyer
   */
  emitToRoom(room: string, event: string, data: any): void {
    if (!this.io) {
      logger.warn('Tentative d\'émission sans Socket.io initialisé', { room, event });
      return;
    }
    this.io.to(room).emit(event, data);
  }

  /**
   * Émet un événement à un utilisateur spécifique (tous ses sockets)
   * 
   * @param userId - L'ID de l'utilisateur
   * @param event - Le nom de l'événement
   * @param data - Les données à envoyer
   */
  emitToUser(userId: string, event: string, data: any): void {
    const connections = this.userConnections.get(userId);
    if (!connections || !this.io) {
      return;
    }

    for (const socketId of connections) {
      this.io.to(socketId).emit(event, data);
    }
  }

  /**
   * Récupère les sockets d'une room
   * 
   * @param room - Le nom de la room
   * @returns Promise avec les sockets de la room
   */
  async getSocketsInRoom(room: string): Promise<AuthSocket[]> {
    if (!this.io) {
      return [];
    }
    const sockets = await this.io.in(room).fetchSockets();
    return sockets as unknown as AuthSocket[];
  }

  /**
   * Vérifie si un utilisateur est connecté
   * 
   * @param userId - L'ID de l'utilisateur
   * @returns true si l'utilisateur a au moins une connexion active
   */
  isUserConnected(userId: string): boolean {
    return this.getConnectionCount(userId) > 0;
  }

  /**
   * Obtient les IDs de tous les utilisateurs connectés
   * 
   * @returns Array des user IDs connectés
   */
  getConnectedUserIds(): string[] {
    return Array.from(this.userConnections.keys());
  }
}

// ==========================================
// Export Singleton
// ==========================================

/** Instance singleton du gestionnaire Socket.io */
export const socketHandler = new SocketHandler();

/** Export par défaut */
export default socketHandler;