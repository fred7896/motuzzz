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
import { useGameStore } from '@/store/gameStore';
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
  const [gameRankings, setGameRankings] = useState<any[] | null>(null);
  const [finalWord, setFinalWord] = useState<string | null>(null);

  const {
    grid,
    keyboard,
    isRevealing,
    handleKeyPress,
    startGame,
  } = useGame(gameId);

  // Get multi-word progress and elimination status from store
  const { wordsFound, totalWords, isEliminated } = useGameStore();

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
        console.log('[MultiplayerGame] wordLength:', gameData.wordLength, 'wordCount:', gameData.wordCount, 'maxAttempts:', gameData.maxAttempts);
        setGame(gameData);

        // Initialize game settings in store
        useGameStore.setState({
          totalWords: gameData.wordCount || 1,
          wordsFound: 0,
          currentWordIndex: 0,
          wordLength: gameData.wordLength || 5,
          maxAttempts: gameData.maxAttempts || 6,
        });

        // Determine initial phase based on game status
        if (gameData.status === 'waiting') {
          setGamePhase('lobby');
        } else if (gameData.status === 'in_progress') {
          setGamePhase('playing');
          // Get word length and max attempts from game
          const wordLength = gameData.wordLength || 5;
          const maxAttempts = gameData.maxAttempts || 6;
          console.log('[MultiplayerGame] Game in progress, starting with wordLength:', wordLength, 'maxAttempts:', maxAttempts);
          startGame('multiplayer', gameId, wordLength, maxAttempts);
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

    const handleGameStarted = (data?: { wordLength?: number; maxAttempts?: number }) => {
      setGamePhase('playing');
      if (gameId) {
        // Use word length from event data, or from game object, or default to 5
        const wordLength = data?.wordLength || game?.wordLength || 5;
        const maxAttempts = data?.maxAttempts || game?.maxAttempts || 6;
        console.log('[MultiplayerGame] Starting game with wordLength:', wordLength, 'maxAttempts:', maxAttempts);
        startGame('multiplayer', gameId, wordLength, maxAttempts);
      }
    };

    const handleGameFinished = (data: { rankings: any[]; word?: string }) => {
      console.log('[MultiplayerGame] Game finished:', data);
      console.log('[MultiplayerGame] Rankings received:', data.rankings);
      setGamePhase('finished');
      // Store rankings and final word in separate states
      setGameRankings(data.rankings);
      setFinalWord(data.word || null);
    };

    // Subscribe to events
    if (socket) {
      socket.on('player_joined', handlePlayerJoined);
      socket.on('player_left', handlePlayerLeft);
      socket.on('game_starting', handleGameStarting);
      socket.on('game_started', handleGameStarted);
      socket.on('game_finished', handleGameFinished);
    }

    return () => {
      if (socket) {
        socket.off('player_joined', handlePlayerJoined);
        socket.off('player_left', handlePlayerLeft);
        socket.off('game_starting', handleGameStarting);
        socket.off('game_started', handleGameStarted);
        socket.off('game_finished', handleGameFinished);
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
    if (gameId && game) {
      const wordLength = game.wordLength || 5;
      const maxAttempts = game.maxAttempts || 6;
      console.log('[MultiplayerGame] handleCountdownComplete - game:', game);
      console.log('[MultiplayerGame] handleCountdownComplete - wordLength:', wordLength, 'maxAttempts:', maxAttempts);
      startGame('multiplayer', gameId, wordLength, maxAttempts);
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
          {totalWords > 1 && (
            <div className="word-progress">
              Mot {wordsFound + 1}/{totalWords}
            </div>
          )}
          <div className="game-id">Partie : {gameId?.slice(0, 8)}...</div>
        </div>

        {isEliminated && (
          <div className="spectator-banner">
            <p>Vous avez été éliminé</p>
            <p className="spectator-message">Vous observez les autres joueurs...</p>
          </div>
        )}

        <div className="game-board">
          <Grid grid={grid} isRevealing={isRevealing} />
        </div>

        {!isEliminated && (
          <div className="game-keyboard">
            <Keyboard keyboard={keyboard} onKeyClick={handleKeyClick} />
          </div>
        )}

        {isEliminated && (
          <div className="spectator-info">
            <p>La partie continue pour les autres joueurs</p>
            <p>Nombre de joueurs actifs : {players.filter(p => p.id !== user?.id).length}</p>
          </div>
        )}
      </div>
    );
  }

  if (gamePhase === 'finished') {
    console.log('[MultiplayerGame] Rendering finished phase');
    console.log('[MultiplayerGame] Rankings:', gameRankings);
    console.log('[MultiplayerGame] Final word:', finalWord);

    return (
      <div className="game-page game-finished">
        <div className="results-container">
          <h2>Partie terminée</h2>

          {finalWord && (
            <div className="final-word">
              <span className="label">Mot final :</span>
              <span className="word">{finalWord}</span>
            </div>
          )}

          {gameRankings && gameRankings.length > 0 && (
            <div className="rankings">
              <h3>Classement</h3>
              <div className="rankings-list">
                {gameRankings.map((ranking: any, index: number) => {
                  const isCurrentUser = ranking.userId === user?.id;
                  const rankClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : '';

                  return (
                    <div
                      key={ranking.userId}
                      className={`ranking-item ${isCurrentUser ? 'current-user' : ''} ${rankClass}`}
                    >
                      <div className="rank">
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                      </div>
                      <div className="player-info">
                        <div className="username">
                          {ranking.username}
                          {isCurrentUser && <span className="you-badge">Vous</span>}
                        </div>
                        <div className="stats">
                          <span className={`status ${ranking.found ? 'found' : 'eliminated'}`}>
                            {ranking.found ? 'Trouvé' : 'Éliminé'}
                          </span>
                          {ranking.found && (
                            <>
                              <span className="attempts">{ranking.attempts} essais</span>
                              <span className="score">{ranking.score} pts</span>
                              {ranking.completionTime && (
                                <span className="time">⏱️ {Math.round(ranking.completionTime)}s</span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="actions">
            <button className="btn-primary" onClick={() => window.location.href = '/'}>
              Retour à l'accueil
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

export default MultiplayerGame;
