/**
 * Chat Socket Handler
 * 
 * Gestionnaire des événements WebSocket liés au chat en temps réel.
 * Gère l'envoi de messages, les indicateurs de frappe, et la récupération
 * de l'historique des messages.
 * 
 * @module socket/chat.socket
 */

import { Server as SocketIOServer, Socket } from 'socket.io';
import { AppDataSource } from '../config/database';
import { ChatMessage } from '../entities/ChatMessage.entity';
import { User } from '../entities/User.entity';
import { logger } from '../utils/logger';

// ==========================================
// Types & Interfaces
// ==========================================

/**
 * Socket authentifié avec les informations utilisateur
 */
interface AuthSocket extends Socket {
  /** L'utilisateur authentifié */
  user: User;
}

/**
 * Données pour envoyer un message
 */
interface SendMessageData {
  /** Identifiant de la partie */
  gameId: string;
  /** Contenu du message */
  message: string;
}

/**
 * Données pour l'indicateur de frappe
 */
interface TypingData {
  /** Identifiant de la partie */
  gameId: string;
}

/**
 * Données pour récupérer l'historique
 */
interface GetMessagesData {
  /** Identifiant de la partie */
  gameId: string;
  /** Nombre maximum de messages (défaut: 50) */
  limit?: number;
}

/**
 * Réponse standard des callbacks
 */
interface SocketResponse<T = any> {
  /** Indique si l'opération a réussi */
  success: boolean;
  /** Données de retour en cas de succès */
  data?: T;
  /** Message d'erreur en cas d'échec */
  error?: string;
}

/**
 * Structure d'un message formaté pour l'émission
 */
interface FormattedMessage {
  /** Identifiant unique du message */
  id: string;
  /** Identifiant de l'utilisateur */
  userId: string;
  /** Nom d'utilisateur */
  username: string;
  /** URL de l'avatar */
  avatarUrl: string | null;
  /** Contenu du message */
  message: string;
  /** Horodatage ISO */
  timestamp: string;
}

// ==========================================
// Constantes
// ==========================================

/**
 * Préfixe utilisé pour les rooms de jeu
 */
const GAME_ROOM_PREFIX = 'game:';

/**
 * Longueur maximale d'un message
 */
const MAX_MESSAGE_LENGTH = 500;

/**
 * Nombre maximum de messages par défaut à récupérer
 */
const DEFAULT_MESSAGE_LIMIT = 50;

/**
 * Limite absolue du nombre de messages
 */
const MAX_MESSAGE_LIMIT = 200;

/**
 * Durée minimale entre les indicateurs de frappe (ms)
 * Pour éviter le spam
 */
const TYPING_THROTTLE_MS = 1000;

// ==========================================
// Chat Socket Handler
// ==========================================

/**
 * Configure les gestionnaires d'événements de chat pour un socket
 * 
 * Événements gérés :
 * - `send_message` : Envoyer un message dans une partie
 * - `typing` : Indiquer qu'on est en train d'écrire
 * - `get_messages` : Récupérer l'historique des messages
 * 
 * @param io - L'instance Socket.io
 * @param socket - Le socket authentifié de l'utilisateur
 * 
 * @example
 * ```typescript
 * // Côté client - Envoyer un message
 * socket.emit('send_message', { 
 *   gameId: '123', 
 *   message: 'Bonne chance!' 
 * }, (response) => {
 *   if (response.success) {
 *     console.log('Message envoyé');
 *   }
 * });
 * 
 * // Écouter les nouveaux messages
 * socket.on('new_message', (data) => {
 *   console.log(`${data.username}: ${data.message}`);
 * });
 * 
 * // Écouter les indicateurs de frappe
 * socket.on('player_typing', (data) => {
 *   console.log(`${data.username} est en train d'écrire...`);
 * });
 * ```
 */
export default function chatSocketHandler(
  io: SocketIOServer,
  socket: AuthSocket
): void {
  const user = socket.user;
  const chatRepository = AppDataSource.getRepository(ChatMessage);

  // Map pour throttle les indicateurs de frappe
  const lastTypingEmit: Map<string, number> = new Map();

  // Helper pour construire le nom de la room
  const getRoom = (gameId: string): string => `${GAME_ROOM_PREFIX}${gameId}`;

  // ==========================================
  // Envoyer un message
  // ==========================================

  /**
   * Événement: send_message
   * 
   * Envoie un message dans le chat d'une partie.
   * - Valide le message (longueur, contenu)
   * - Sauvegarde en base de données
   * - Diffuse à tous les joueurs de la partie
   * 
   * @emits new_message - À tous les joueurs de la partie
   */
  socket.on('send_message', async (
    data: SendMessageData,
    callback: (response: SocketResponse) => void
  ) => {
    const { gameId, message } = data;

    logger.debug('Envoi de message', {
      gameId,
      userId: user.id,
      messageLength: message?.length,
    });

    try {
      // Validation du message
      const validationError = validateMessage(message);
      if (validationError) {
        callback({
          success: false,
          error: validationError,
        });
        return;
      }

      // Nettoyer le message
      const cleanMessage = sanitizeMessage(message);

      // Créer et sauvegarder le message
      const chatMessage = chatRepository.create({
        gameId,
        userId: user.id,
        message: cleanMessage,
      });
      
      await chatRepository.save(chatMessage);

      logger.info('Message de chat enregistré', {
        messageId: chatMessage.id,
        gameId,
        userId: user.id,
      });

      // Formater le message pour l'émission
      const formattedMessage: FormattedMessage = {
        id: chatMessage.id,
        userId: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        message: chatMessage.message,
        timestamp: chatMessage.createdAt.toISOString(),
      };

      // Diffuser à tous les joueurs de la room (y compris l'expéditeur)
      io.to(getRoom(gameId)).emit('new_message', formattedMessage);

      callback({ success: true });
    } catch (error: any) {
      logger.error('Erreur lors de l\'envoi du message', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      callback({
        success: false,
        error: 'Impossible d\'envoyer le message',
      });
    }
  });

  // ==========================================
  // Indicateur de frappe
  // ==========================================

  /**
   * Événement: typing
   * 
   * Indique aux autres joueurs qu'on est en train d'écrire.
   * Throttlé pour éviter le spam (max 1 émission par seconde par room).
   * 
   * @emits player_typing - Aux autres joueurs de la partie
   */
  socket.on('typing', (data: TypingData) => {
    const { gameId } = data;
    const throttleKey = `${user.id}:${gameId}`;
    const now = Date.now();

    // Vérifier le throttle
    const lastEmit = lastTypingEmit.get(throttleKey) || 0;
    if (now - lastEmit < TYPING_THROTTLE_MS) {
      return; // Ignorer si trop fréquent
    }

    // Mettre à jour le timestamp
    lastTypingEmit.set(throttleKey, now);

    // Émettre aux autres joueurs (pas à soi-même)
    socket.to(getRoom(gameId)).emit('player_typing', {
      userId: user.id,
      username: user.username,
    });
  });

  // ==========================================
  // Récupérer l'historique des messages
  // ==========================================

  /**
   * Événement: get_messages
   * 
   * Récupère l'historique des messages d'une partie.
   * Les messages sont retournés du plus ancien au plus récent.
   * 
   * @param limit - Nombre de messages à récupérer (max 200)
   */
  socket.on('get_messages', async (
    data: GetMessagesData,
    callback: (response: SocketResponse<{ messages: FormattedMessage[] }>) => void
  ) => {
    const { gameId, limit = DEFAULT_MESSAGE_LIMIT } = data;

    logger.debug('Récupération de l\'historique du chat', {
      gameId,
      limit,
      userId: user.id,
    });

    try {
      // Limiter le nombre de messages
      const safeLimit = Math.min(Math.max(1, limit), MAX_MESSAGE_LIMIT);

      // Récupérer les messages avec les utilisateurs
      const messages = await chatRepository.find({
        where: { gameId },
        relations: ['user'],
        order: { createdAt: 'DESC' },
        take: safeLimit,
      });

      // Formatter les messages (du plus ancien au plus récent)
      const formattedMessages: FormattedMessage[] = messages
        .reverse()
        .map((m) => ({
          id: m.id,
          userId: m.user.id,
          username: m.user.username,
          avatarUrl: m.user.avatarUrl,
          message: m.message,
          timestamp: m.createdAt.toISOString(),
        }));

      logger.debug('Historique du chat récupéré', {
        gameId,
        count: formattedMessages.length,
      });

      callback({
        success: true,
        data: { messages: formattedMessages },
      });
    } catch (error: any) {
      logger.error('Erreur lors de la récupération de l\'historique', {
        gameId,
        userId: user.id,
        error: error.message,
      });

      callback({
        success: false,
        error: 'Impossible de récupérer l\'historique',
      });
    }
  });

  // ==========================================
  // Nettoyage à la déconnexion
  // ==========================================

  socket.on('disconnect', () => {
    // Nettoyer le map de throttle
    for (const key of lastTypingEmit.keys()) {
      if (key.startsWith(`${user.id}:`)) {
        lastTypingEmit.delete(key);
      }
    }
  });
}

// ==========================================
// Fonctions Utilitaires
// ==========================================

/**
 * Valide un message de chat
 * 
 * @param message - Le message à valider
 * @returns Message d'erreur ou null si valide
 */
function validateMessage(message: string | undefined | null): string | null {
  // Vérifier que le message existe
  if (!message || typeof message !== 'string') {
    return 'Le message est requis';
  }

  // Vérifier la longueur minimale
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    return 'Le message ne peut pas être vide';
  }

  // Vérifier la longueur maximale
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return `Le message ne peut pas dépasser ${MAX_MESSAGE_LENGTH} caractères`;
  }

  return null;
}

/**
 * Nettoie et sanitize un message
 * 
 * Opérations effectuées :
 * - Suppression des espaces en début/fin
 * - Normalisation des espaces multiples
 * - Suppression des caractères de contrôle
 * 
 * @param message - Le message à nettoyer
 * @returns Le message nettoyé
 */
function sanitizeMessage(message: string): string {
  return message
    .trim()
    // Remplacer les espaces multiples par un seul espace
    .replace(/\s+/g, ' ')
    // Supprimer les caractères de contrôle (sauf newline)
    .replace(/[\x00-\x09\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Limiter les sauts de ligne consécutifs
    .replace(/\n{3,}/g, '\n\n');
}

/**
 * Vérifie si un utilisateur peut envoyer des messages dans une partie
 * (Peut être étendu pour ajouter des vérifications de permissions)
 * 
 * @param userId - L'identifiant de l'utilisateur
 * @param gameId - L'identifiant de la partie
 * @returns true si l'utilisateur peut envoyer des messages
 */
async function canSendMessage(userId: string, gameId: string): Promise<boolean> {
  // Pour l'instant, tout utilisateur authentifié peut envoyer des messages
  // On pourrait ajouter des vérifications comme :
  // - L'utilisateur participe à la partie
  // - L'utilisateur n'est pas mute
  // - La partie n'est pas archivée
  return true;
}

// ==========================================
// Types Exportés
// ==========================================

export type { FormattedMessage, SendMessageData, TypingData, GetMessagesData };