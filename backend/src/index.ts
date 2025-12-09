import 'reflect-metadata';
import dotenv from 'dotenv';

// ⚠️ CRITICAL: Load environment variables FIRST, before any other imports
// This ensures all modules can access environment variables during initialization
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createServer } from 'http';

import { logger } from './utils/logger';
import { AppDataSource } from './config/database';
import socketHandler from './socket/socket.handler';
import authRoutes from './routes/auth.routes';
import friendRoutes from './routes/friend.routes';
import leaderboardRoutes from './routes/leaderboard.routes';
import achievementRoutes from './routes/achievement.routes';
import wordRoutes from './routes/word.routes';
import gameRoutes from './routes/game.routes';
import leaderboardResetJobs from './jobs/leaderboard-reset.job';

// ==========================================
// Configuration Express
// ==========================================

const app = express();
const server = createServer(app);

// Middleware de sécurité
app.use(helmet({
  // Permettre les connexions WebSocket
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", "ws:", "wss:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Parser JSON
app.use(express.json({ limit: '10kb' }));

// Parser URL encoded
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ==========================================
// Routes API
// ==========================================

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Routes d'authentification
app.use('/api/auth', authRoutes);

// Routes d'amis
app.use('/api/friends', friendRoutes);

// Routes de leaderboard
app.use('/api/leaderboards', leaderboardRoutes);

// Routes d'achievements
app.use('/api/achievements', achievementRoutes);

// Routes de mots
app.use('/api/words', wordRoutes);

// Routes de parties
app.use('/api/games', gameRoutes);

// TODO: Ajouter d'autres routes
// app.use('/api/users', userRoutes);

// ==========================================
// Gestion des Erreurs
// ==========================================

// Route 404
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.path,
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
  });

  // Ne pas exposer les détails de l'erreur en production
  const isDev = process.env.NODE_ENV === 'development';
  
  res.status(err.status || 500).json({
    success: false,
    message: isDev ? err.message : 'Internal server error',
    ...(isDev && { stack: err.stack }),
  });
});

// ==========================================
// Démarrage du Serveur
// ==========================================

const PORT = parseInt(process.env.PORT || '3000', 10);

/**
 * Initialise et démarre le serveur
 */
async function startServer(): Promise<void> {
  try {
    // 1. Connexion à la base de données
    logger.info('Connexion à la base de données...');
    await AppDataSource.initialize();
    logger.info('Base de données connectée avec succès');

    // 2. Initialisation de Socket.io
    logger.info('Initialisation de Socket.io...');
    socketHandler.initialize(server);
    logger.info('Socket.io initialisé avec succès');

    // 3. Démarrage des jobs cron de leaderboard
    logger.info('Démarrage des jobs cron de leaderboard...');
    leaderboardResetJobs.start();
    logger.info('Jobs cron de leaderboard démarrés');

    // 4. Démarrage du serveur HTTP
    server.listen(PORT, () => {
      logger.info(`🚀 Serveur démarré sur le port ${PORT}`);
      logger.info(`📡 WebSocket prêt pour les connexions`);
      logger.info(`🌍 Environnement: ${process.env.NODE_ENV || 'development'}`);
      logger.info(`📊 Jobs cron de leaderboard actifs`);
    });

    // 5. Gestion des signaux d'arrêt
    setupGracefulShutdown();

  } catch (error) {
    logger.error('Erreur lors du démarrage du serveur', { error });
    process.exit(1);
  }
}

/**
 * Configure l'arrêt gracieux du serveur
 */
function setupGracefulShutdown(): void {
  const shutdown = async (signal: string) => {
    logger.info(`Signal ${signal} reçu. Arrêt gracieux du serveur...`);

    // Arrêter d'accepter de nouvelles connexions
    server.close(() => {
      logger.info('Serveur HTTP fermé');
    });

    try {
      // Arrêter les jobs cron
      if (leaderboardResetJobs.isActive()) {
        leaderboardResetJobs.stop();
        logger.info('Jobs cron de leaderboard arrêtés');
      }

      // Fermer la connexion à la base de données
      if (AppDataSource.isInitialized) {
        await AppDataSource.destroy();
        logger.info('Connexion à la base de données fermée');
      }

      logger.info('Arrêt gracieux terminé');
      process.exit(0);
    } catch (error) {
      logger.error('Erreur lors de l\'arrêt gracieux', { error });
      process.exit(1);
    }
  };

  // Écouter les signaux d'arrêt
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // Gestion des erreurs non capturées
  process.on('uncaughtException', (error) => {
    logger.error('Exception non capturée', { error: error.message, stack: error.stack });
    shutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Promesse rejetée non gérée', { reason, promise });
  });
}

// Démarrer le serveur
startServer();

// ==========================================
// Exports
// ==========================================

export { app, server };