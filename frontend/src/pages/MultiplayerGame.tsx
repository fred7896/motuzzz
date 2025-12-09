import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import api from '@/services/api';
import GameLobby from '@/components/game/GameLobby';
import Countdown from '@/components/game/Countdown';
import Grid from '@/components/game/Grid';
import Keyboard from '@/components/game/Keyboard';
import { Game as GameType, Player, GameStatus } from '@/types';
import { useGame } from '@/hooks/useGame';
import './Game.less';

type GamePhase = 'loading' | 'lobby' | 'countdown' | 'playing' | 'finished';

const MultiplayerGame = () => {
  const { gameId } = useParams<{ gameId: string }>();
  const { user } = useAuth();
  const { socket, emit } = useSocket();

  const [gamePhase, setGamePhase] = useState<GamePhase>('loading');
  const [game, setGame] = useState<GameType | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState<string | null>(null);

  const {
    grid,
    keyboard,
    isRevealing,
    handleKeyPress,
    startGame,
  } = useGame(gameId);

  // Load game data
  useEffect(() => {
    const loadGame = async () => {
      if (!gameId) {
        setError('ID de partie manquant');
        return;
      }

      try {
        const response = await api.get(`/games/${gameId}`);
        const gameData = response.data.data;
        console.log('[MultiplayerGame] Game data received:', gameData);
        console.log('[MultiplayerGame] hostId:', gameData.hostId);
        console.log('[MultiplayerGame] createdBy:', gameData.createdBy);
        setGame(gameData);

        // Determine initial phase based on game status
        if (gameData.status === 'waiting') {
          setGamePhase('lobby');
        } else if (gameData.status === 'in_progress') {
          setGamePhase('playing');
          // Get word length from game
          const wordLength = gameData.wordLength || 5;
          console.log('[MultiplayerGame] Game in progress, starting with wordLength:', wordLength);
          startGame('multiplayer', gameId, wordLength);
        } else if (gameData.status === 'completed') {
          setGamePhase('finished');
        }
      } catch (err: any) {
        setError(err.response?.data?.message || 'Erreur lors du chargement de la partie');
      }
    };

    loadGame();
  }, [gameId, startGame]);

  // Socket event handlers
  useEffect(() => {
    if (!socket || !gameId) return;

    // Join the game room and fetch existing players
    const joinGame = () => {
      if (!socket) {
        console.warn('Socket not connected');
        return;
      }

      // Join via socket
      socket.emit('join_game', { gameId }, (response: any) => {
        console.log('[MultiplayerGame] join_game response:', response);

        if (response.success) {
          // Then fetch all players
          socket.emit('get_game_players', { gameId }, (playersResponse: any) => {
            console.log('[MultiplayerGame] get_game_players response:', playersResponse);
            console.log('[MultiplayerGame] players data:', playersResponse.data?.players);

            if (playersResponse.success && playersResponse.data?.players) {
              const playersList: Player[] = playersResponse.data.players.map((p: any) => {
                console.log('[MultiplayerGame] mapping player:', p);
                return {
                  id: p.id,
                  username: p.username,
                  avatar: p.avatarUrl || undefined,
                  found: p.found || false,
                  attempts: p.attempts || 0,
                  isOnline: true,
                };
              });
              console.log('[MultiplayerGame] final players list:', playersList);
              setPlayers(playersList);
            }
          });
        } else {
          console.error('[MultiplayerGame] Failed to join game:', response.error);
        }
      });
    };

    joinGame();

    // Listen for player updates
    const handlePlayerJoined = (data: { user: { id: string; username: string; avatarUrl: string | null } }) => {
      console.log('[MultiplayerGame] player_joined event:', data);
      setPlayers((prev) => {
        const newPlayer: Player = {
          id: data.user.id,
          username: data.user.username,
          avatar: data.user.avatarUrl || undefined,
          found: false,
          attempts: 0,
          isOnline: true,
        };
        // Éviter les doublons - si le joueur existe déjà, ne pas l'ajouter
        if (prev.find(p => p.id === newPlayer.id)) {
          console.log('[MultiplayerGame] Player already in list, skipping:', newPlayer.id);
          return prev;
        }
        console.log('[MultiplayerGame] Adding new player to list:', newPlayer.username);
        return [...prev, newPlayer];
      });
    };

    const handlePlayerLeft = (data: { userId: string }) => {
      setPlayers((prev) => prev.filter(p => p.id !== data.userId));
    };

    const handleGameStarting = () => {
      setGamePhase('countdown');
    };

    const handleGameStarted = (data?: { wordLength?: number }) => {
      setGamePhase('playing');
      if (gameId) {
        // Use word length from event data, or from game object, or default to 5
        const wordLength = data?.wordLength || game?.wordLength || 5;
        console.log('[MultiplayerGame] Starting game with wordLength:', wordLength);
        startGame('multiplayer', gameId, wordLength);
      }
    };

    // Subscribe to events
    if (socket) {
      socket.on('player_joined', handlePlayerJoined);
      socket.on('player_left', handlePlayerLeft);
      socket.on('game_starting', handleGameStarting);
      socket.on('game_started', handleGameStarted);
    }

    return () => {
      if (socket) {
        socket.off('player_joined', handlePlayerJoined);
        socket.off('player_left', handlePlayerLeft);
        socket.off('game_starting', handleGameStarting);
        socket.off('game_started', handleGameStarted);
      }
    };
  }, [socket, gameId, startGame, emit]);

  // Handle start game (host only)
  const handleStartGame = () => {
    if (!gameId || !socket) return;

    console.log('[MultiplayerGame] Starting game:', gameId);

    // Emit start game event
    socket.emit('start_game', { gameId }, (response: any) => {
      console.log('[MultiplayerGame] start_game response:', response);

      if (response.success) {
        // The game_starting event will be received and trigger countdown
        console.log('[MultiplayerGame] Game start initiated successfully');
      } else {
        console.error('[MultiplayerGame] Failed to start game:', response.error);
        setError(response.error || 'Impossible de démarrer la partie');
      }
    });
  };

  // Handle countdown complete
  const handleCountdownComplete = () => {
    setGamePhase('playing');
    if (gameId) {
      startGame('multiplayer', gameId);
    }
  };

  // Handle keyboard click
  const handleKeyClick = (key: string) => {
    handleKeyPress(key);
  };

  if (error) {
    return (
      <div className="game-page game-error">
        <h2>Erreur</h2>
        <p>{error}</p>
        <button onClick={() => window.location.href = '/'}>
          Retour à l'accueil
        </button>
      </div>
    );
  }

  if (gamePhase === 'loading' || !game) {
    return (
      <div className="game-page game-loading">
        <div className="loader-spinner"></div>
        <p>Chargement de la partie...</p>
      </div>
    );
  }

  if (gamePhase === 'lobby') {
    return (
      <div className="game-page">
        <GameLobby
          game={game}
          players={players}
          onStartGame={handleStartGame}
        />
      </div>
    );
  }

  if (gamePhase === 'countdown') {
    return <Countdown onComplete={handleCountdownComplete} duration={4} />;
  }

  if (gamePhase === 'playing') {
    return (
      <div className="game-page">
        <div className="game-header">
          <div className="game-mode-badge">Multijoueur</div>
          <div className="game-id">Partie : {gameId?.slice(0, 8)}...</div>
        </div>

        <div className="game-board">
          <Grid grid={grid} isRevealing={isRevealing} />
        </div>

        <div className="game-keyboard">
          <Keyboard keyboard={keyboard} onKeyClick={handleKeyClick} />
        </div>
      </div>
    );
  }

  if (gamePhase === 'finished') {
    return (
      <div className="game-page game-finished">
        <h2>Partie terminée</h2>
        <button onClick={() => window.location.href = '/'}>
          Retour à l'accueil
        </button>
      </div>
    );
  }

  return null;
};

export default MultiplayerGame;
