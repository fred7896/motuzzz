import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import api from '@/services/api';
import GameLobby from '@/components/game/GameLobby';
import Countdown from '@/components/game/Countdown';
import Grid from '@/components/game/Grid';
import Keyboard from '@/components/game/Keyboard';
import MiniGrid from '@/components/game/MiniGrid';
import { Game as GameType, Player } from '@/types';
import { useGame } from '@/hooks/useGame';
import { useGameStore } from '@/store/gameStore';
import chronoWhite from '@/assets/images/chrono_white.svg';
import './Game.less';

type GamePhase = 'loading' | 'lobby' | 'countdown' | 'playing' | 'finished';

const MultiplayerGame = () => {
  const { gameId } = useParams<{ gameId: string }>();
  const { user } = useAuth();
  const { socket, emit } = useSocket();

  const [gamePhase, setGamePhase] = useState<GamePhase>('loading');
  const [countdownCompleted, setCountdownCompleted] = useState(false);
  const [gameStartData, setGameStartData] = useState<{
    wordLength?: number;
    maxAttempts?: number;
    firstLetter?: string;
  } | null>(null);
  const [game, setGame] = useState<GameType | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [gameRankings, setGameRankings] = useState<any[] | null>(null);
  const [finalWord, setFinalWord] = useState<string | null>(null);
  const [finalWords, setFinalWords] = useState<string[] | null>(null);
  const [otherPlayersProgress, setOtherPlayersProgress] = useState<Map<string, {
    username: string;
    attempts: number;
    found: boolean;
    currentWordIndex: number;
    allResults: Array<Array<'correct' | 'present' | 'absent'>>; // Tous les résultats de toutes les tentatives
  }>>(new Map());

  const {
    grid,
    keyboard,
    isRevealing,
    handleKeyPress,
    startGame,
  } = useGame(gameId);

  // Get multi-word progress and elimination status from store
  // TODO: remove unused variable
  // const { wordsFound, totalWords, isEliminated, isGameOver, isWinner, previousWordsHistory, wordLength, maxAttempts, isTransitioning } = useGameStore();
  const { wordsFound, totalWords, isEliminated, isWinner, previousWordsHistory, wordLength, maxAttempts, isTransitioning } = useGameStore();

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
        } else if (gameData.status === 'active') {
          // Don't initialize the game here - wait for game_started socket event
          // which will have the correct wordLength, maxAttempts, and firstLetter
          setGamePhase('playing');
          console.log('[MultiplayerGame] Game active, waiting for game_started socket event to initialize');
        } else if (gameData.status === 'finished') {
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

    const handleGameStarting = (data?: { wordLength?: number; maxAttempts?: number; firstLetter?: string }) => {
      console.log('[MultiplayerGame] game_starting event received:', data);
      console.log('[MultiplayerGame] transitioning to countdown');
      setGameStartData(data || null); // Store the game start data for fallback
      setCountdownCompleted(false); // Reset the flag for new countdown
      setGamePhase('countdown');
    };

    const handleGameStarted = (data?: { wordLength?: number; maxAttempts?: number; firstLetter?: string }) => {
      console.log('[MultiplayerGame] game_started event received:', data);
      console.log('[MultiplayerGame] Current gamePhase:', gamePhase);

      // Only transition to playing if not already there (handles case where fallback was used)
      if (gamePhase !== 'playing') {
        setGamePhase('playing');
        console.log('[MultiplayerGame] Transitioned to playing phase');
      } else {
        console.log('[MultiplayerGame] Already in playing phase, skipping transition');
      }

      if (gameId) {
        // Use word length from event data, or from stored data, or from game object, or default to 5
        const wordLength = data?.wordLength || gameStartData?.wordLength || game?.wordLength || 5;
        const maxAttempts = data?.maxAttempts || gameStartData?.maxAttempts || game?.maxAttempts || 6;
        const firstLetter = data?.firstLetter || gameStartData?.firstLetter;
        console.log('[MultiplayerGame] Starting game with wordLength:', wordLength, 'maxAttempts:', maxAttempts, 'firstLetter:', firstLetter);
        
        // Only call startGame if we are NOT already in playing phase or if the game parameters have changed
        // This prevents resetting the game state (and clearing the input) if the event is received multiple times
        // or if the component re-renders
        const currentGameStore = useGameStore.getState();
        if (currentGameStore.status !== 'in_progress' || currentGameStore.wordLength !== wordLength) {
             startGame('multiplayer', gameId, wordLength, maxAttempts, firstLetter);
        } else {
            console.log('[MultiplayerGame] Game already in progress with correct parameters, skipping startGame');
        }

        // Clear stored data after successful game start
        setGameStartData(null);
      }
    };

    const handleGameFinished = (data: { rankings: any[]; word?: string; words?: string[] }) => {
      console.log('[MultiplayerGame] Game finished event received:', data);
      console.log('[MultiplayerGame] Rankings received:', data.rankings);
      console.log('[MultiplayerGame] Current phase:', gamePhase);
      console.log('[MultiplayerGame] isEliminated:', isEliminated);

      // Save final word to history if eliminated and still on current word
      const { isEliminated: storeEliminated, isGameOver } = useGameStore.getState();
      if (storeEliminated && !isGameOver) {
        console.log('[MultiplayerGame] Saving eliminated player final state to history');
        const { saveCurrentWordToHistory } = useGameStore.getState();
        saveCurrentWordToHistory(false); // Player was eliminated
      }

      // Deduplicate rankings by userId (keep first occurrence)
      const uniqueRankings = data.rankings.reduce((acc: any[], ranking: any) => {
        if (!acc.find(r => r.userId === ranking.userId)) {
          acc.push(ranking);
        }
        return acc;
      }, []);

      console.log('[MultiplayerGame] Rankings after deduplication:', uniqueRankings);

      setGamePhase('finished');
      // Store rankings and final word in separate states
      setGameRankings(uniqueRankings);
      setFinalWord(data.word || null);
      setFinalWords(data.words || (data.word ? [data.word] : null));
    };

    const handlePlayerProgress = (data: {
      userId: string;
      username: string;
      attempts: number;
      found: boolean;
      currentWordIndex?: number;
      lastGuessResult?: Array<'correct' | 'present' | 'absent'>;
    }) => {
      console.log('[MultiplayerGame] Player progress:', data);

      // Ne pas afficher notre propre progression
      if (data.userId === user?.id) return;

      setOtherPlayersProgress(prev => {
        const newMap = new Map(prev);
        const existingPlayer = prev.get(data.userId);

        // Accumuler tous les résultats des tentatives
        const allResults = existingPlayer?.allResults || [];
        if (data.lastGuessResult && data.lastGuessResult.length > 0) {
          // Ajouter le nouveau résultat seulement s'il est différent du dernier
          const lastResult = allResults[allResults.length - 1];
          const isDifferent = !lastResult ||
            JSON.stringify(lastResult) !== JSON.stringify(data.lastGuessResult);

          if (isDifferent) {
            allResults.push(data.lastGuessResult);
          }
        }

        newMap.set(data.userId, {
          username: data.username,
          attempts: data.attempts,
          found: data.found,
          currentWordIndex: data.currentWordIndex ?? 0,
          allResults: allResults,
        });
        return newMap;
      });
    };

    const handleNicknameUpdated = (data: { userId: string; nickname: string }) => {
      console.log('[MultiplayerGame] nickname_updated event:', data);
      setPlayers((prev) =>
        prev.map(p =>
          p.id === data.userId
            ? { ...p, nickname: data.nickname }
            : p
        )
      );
    };

    // Subscribe to events BEFORE joining the game
    if (socket) {
      socket.on('player_joined', handlePlayerJoined);
      socket.on('player_left', handlePlayerLeft);
      socket.on('game_starting', handleGameStarting);
      socket.on('game_started', handleGameStarted);
      socket.on('game_finished', handleGameFinished);
      socket.on('player_progress', handlePlayerProgress);
      socket.on('nickname_updated', handleNicknameUpdated);
    }

    // Join the game room and fetch existing players AFTER setting up handlers
    const joinGame = () => {
      if (!socket) {
        console.warn('Socket not connected');
        return;
      }

      // Join via socket
      socket.emit('join_game', { gameId }, (response: any) => {
        console.log('[MultiplayerGame] join_game response:', response);

        if (response.success) {
          // Wait a bit for the socket to be fully added to the room before fetching players
          setTimeout(() => {
            socket.emit('get_game_players', { gameId }, (playersResponse: any) => {
              console.log('[MultiplayerGame] get_game_players response:', playersResponse);
              console.log('[MultiplayerGame] players data:', playersResponse.data?.players);

              if (playersResponse.success && playersResponse.data?.players) {
                const playersList: Player[] = playersResponse.data.players.map((p: any) => {
                  console.log('[MultiplayerGame] mapping player:', p);
                  return {
                    id: p.id,
                    username: p.username,
                    nickname: p.nickname || null,
                    avatar: p.avatarUrl || undefined,
                    found: p.found || false,
                    attempts: p.attempts || 0,
                    isOnline: p.isOnline !== undefined ? p.isOnline : true,
                  };
                });
                console.log('[MultiplayerGame] final players list:', playersList);
                setPlayers(playersList);
              }
            });
          }, 100); // Small delay to ensure socket is in room
        } else {
          console.error('[MultiplayerGame] Failed to join game:', response.error);
        }
      });
    };

    joinGame();

    return () => {
      if (socket) {
        socket.off('player_joined', handlePlayerJoined);
        socket.off('player_left', handlePlayerLeft);
        socket.off('game_starting', handleGameStarting);
        socket.off('game_started', handleGameStarted);
        socket.off('game_finished', handleGameFinished);
        socket.off('player_progress', handlePlayerProgress);
        socket.off('nickname_updated', handleNicknameUpdated);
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
    // Prevent multiple executions due to React Strict Mode or component remounting
    if (countdownCompleted) {
      console.log('[MultiplayerGame] handleCountdownComplete - already executed, skipping');
      return;
    }

    // Fallback: If game_started event wasn't received, transition to playing phase anyway
    // This can happen due to network issues or timing problems
    console.log('[MultiplayerGame] handleCountdownComplete - game_started event may not have been received, using fallback');

    setCountdownCompleted(true);

    if (gamePhase === 'countdown') {
      setGamePhase('playing');
      if (gameId) {
        // Use stored game start data from game_starting event, fallback to game object
        const wordLength = gameStartData?.wordLength || game?.wordLength || 5;
        const maxAttempts = gameStartData?.maxAttempts || game?.maxAttempts || 6;
        const firstLetter = gameStartData?.firstLetter;
        console.log('[MultiplayerGame] Fallback: Starting game with wordLength:', wordLength, 'maxAttempts:', maxAttempts, 'firstLetter:', firstLetter);
        
        // Only call startGame if we are NOT already in playing phase or if the game parameters have changed
        const currentGameStore = useGameStore.getState();
        if (currentGameStore.status !== 'in_progress' || currentGameStore.wordLength !== wordLength) {
             startGame('multiplayer', gameId, wordLength, maxAttempts, firstLetter);
        } else {
            console.log('[MultiplayerGame] Game already in progress with correct parameters, skipping startGame (fallback)');
        }
      }
    }
  };

  // Handle keyboard click
  const handleKeyClick = (key: string) => {
    console.log('[MultiplayerGame] Key clicked:', key);
    handleKeyPress(key);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs.toString().padStart(2, '0')}s`;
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
    // Debug logs
    console.log('[MultiplayerGame] Playing phase - totalWords:', totalWords, 'wordsFound:', wordsFound, 'previousWordsHistory:', previousWordsHistory);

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

        {!isEliminated && wordsFound === totalWords && totalWords > 0 && gamePhase === 'playing' && (
          <div className="spectator-banner success">
            <p>🎉 Félicitations ! Vous avez trouvé tous les mots !</p>
            <p className="spectator-message">En attente des autres joueurs...</p>
          </div>
        )}

        <div className="game-content-with-history">
          {/* {totalWords > 1 && (
            <div className="history-panel">
              <div className="history-panel__title">Historique des mots</div>
              <div className="history-panel__grids">
                {previousWordsHistory.length > 0 ? (
                  previousWordsHistory.map((wordHistory, index) => (
                    <MiniGrid
                      key={index}
                      guesses={wordHistory.guesses}
                      results={wordHistory.results}
                      wordLength={wordHistory.wordLength}
                      maxAttempts={maxAttempts}
                      label={`Mot ${index + 1}${wordHistory.found ? ' ✓' : ' ✗'}`}
                    />
                  ))
                ) : (
                  <div className="history-panel__empty">
                    En attente de l'historique...
                  </div>
                )}
              </div>
            </div>
          )} */}

          {/* Main game area */}
          <div className="game-main-area">
            {/* Show main grid and keyboard if playing OR transitioning */}
            {(!isEliminated && !isWinner && wordsFound < totalWords) || isTransitioning ? (
              <>
                <div className="game-board">
                  <Grid grid={grid} isRevealing={isRevealing} />
                </div>

                <div className="game-keyboard">
                  <Keyboard keyboard={keyboard} onKeyClick={handleKeyClick} />
                </div>
              </>
            ) : (
              /* Spectator View (Eliminated or Finished) */
              <div className="spectator-info">
                {isEliminated ? (
                  <div className="spectator-header">
                    <h3>Vous avez été éliminé</h3>
                    <p>La partie continue pour les autres joueurs...</p>
                  </div>
                ) : (
                  <div className="spectator-header">
                    <h3>Vous avez terminé !</h3>
                    <p>En attente des autres joueurs...</p>
                  </div>
                )}

                {/* Classement provisoire */}
                {players.length > 0 ? (
                  <div className="provisional-rankings">
                    <h4>Classement provisoire</h4>
                    <div className="rankings-list mini">
                      {players
                        .sort((a, b) => {
                          // Joueurs qui ont terminé en premier
                          if (a.found && !b.found) return -1;
                          if (!a.found && b.found) return 1;
                          // Si les deux ont terminé ou non, trier par nombre de tentatives
                          return (a.attempts || 0) - (b.attempts || 0);
                        })
                        .map((player, index) => {
                          const isCurrentPlayer = player.id === user?.id;
                          const otherProgress = otherPlayersProgress.get(player.id);

                          return (
                            <div key={player.id} className={`ranking-item mini ${isCurrentPlayer ? 'current-user' : ''}`}>
                              <div className="rank">{index + 1}</div>
                              <div className="player-info">
                                <div className="username">
                                  {player.username}
                                  {isCurrentPlayer && <span className="you-badge">Vous</span>}
                                </div>
                                <div className="stats">
                                  {player.found ? (
                                    <span className="status completed">✓ Terminé</span>
                                  ) : otherProgress ? (
                                    <span className="status in-progress">
                                      Mot {otherProgress.currentWordIndex + 1}/{totalWords} - {otherProgress.attempts} essais
                                    </span>
                                  ) : isCurrentPlayer ? (
                                    <span className="status in-progress">
                                      Mot {wordsFound + 1}/{totalWords}
                                    </span>
                                  ) : (
                                    <span className="status in-progress">En cours...</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <p>Aucun joueur à afficher</p>
                )}

                {/* Affichage des grilles des autres joueurs */}
                {otherPlayersProgress.size > 0 && (
                  <div className="other-players-grids">
                    {Array.from(otherPlayersProgress.entries()).map(([userId, playerData]) => {
                      // Créer des guesses VIDES (espaces invisibles) pour visualiser uniquement les couleurs
                      const emptyGuesses = Array.from(
                        { length: playerData.allResults.length },
                        () => ' '.repeat(wordLength)
                      );

                      // Utiliser les VRAIES couleurs reçues du backend
                      const realResults = playerData.allResults;

                      // Créer le label avec nom du joueur et numéro du mot
                      const label = totalWords > 1
                        ? `${playerData.username} - Mot ${playerData.currentWordIndex + 1}/${totalWords}`
                        : playerData.username;

                      return (
                        <div key={userId} className="other-player-grid-container">
                          <div className="other-player-info">
                            <span className="other-player-status">
                              {playerData.found ? '✓ Trouvé' : `${playerData.attempts} essai${playerData.attempts > 1 ? 's' : ''}`}
                            </span>
                          </div>
                          <MiniGrid
                            guesses={emptyGuesses}
                            results={realResults}
                            wordLength={wordLength}
                            maxAttempts={maxAttempts}
                            label={label}
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (gamePhase === 'finished') {
    console.log('[MultiplayerGame] Rendering finished phase');
    console.log('[MultiplayerGame] Rankings:', gameRankings);
    console.log('[MultiplayerGame] Final word:', finalWord);
    console.log('[MultiplayerGame] Final words:', finalWords);

    return (
      <div className="game-page game-finished">
        <div className="game-content-with-history">
          {/* History panel - also visible when game is finished */}
          {totalWords > 1 && previousWordsHistory.length > 0 && (
            <div className="history-panel">
              <div className="history-panel__title">Historique des mots</div>
              <div className="history-panel__grids">
                {previousWordsHistory.map((wordHistory, index) => (
                  <MiniGrid
                    key={index}
                    guesses={wordHistory.guesses}
                    results={wordHistory.results}
                    wordLength={wordHistory.wordLength}
                    maxAttempts={maxAttempts}
                    label={`Mot ${index + 1}${wordHistory.found ? ' ✓' : ' ✗'}`}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="results-container">
            <h2>Partie terminée</h2>

            {finalWords && finalWords.length > 0 ? (
              <div className="final-words-list">
                <h3>Solution</h3>
                <div className="words-grid">
                  {finalWords.map((word, index) => {            
                    return (
                      <div key={index} className={`final-word-item `}>
                        <span className="word-label">Mot {index + 1}</span>
                        <span className="word-value">{word}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : finalWord && (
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
                        key={`${ranking.userId}-${index}`}
                        className={`ranking-item ${isCurrentUser ? 'current-user' : ''} ${rankClass}`}
                      >
                        <div className="rank">
                          {`${index + 1}`}
                        </div>
                        <div className="player-info">
                          <div className="username">
                            {ranking.nickname ? (
                              <>
                                {ranking.nickname} <span className="real-username">({ranking.username})</span>
                              </>
                            ) : (
                              ranking.username
                            )}
                            {isCurrentUser && <span className="you-badge">Vous</span>}
                          </div>
                          <div className="stats">
                            {ranking.found && (
                              <>
                                {/* <span className="attempts">{ranking.attempts} essais</span> */}
                                {/* <span className="score">{ranking.score} pts</span> */}
                                {ranking.completionTime && (
                                  <span className="time">
                                    <img src={chronoWhite} alt="time" className="time-icon" />
                                    {formatTime(Math.round(ranking.completionTime))}
                                  </span>
                                )}
                              </>
                            )}
                            {ranking.eloRating !== undefined && (
                              <span className="elo-rating">
                                {ranking.eloRating} ELO
                                {ranking.eloChange !== undefined && ranking.eloChange !== null && (
                                  <span className={`elo-change ${ranking.eloChange >= 0 ? 'positive' : 'negative'}`}>
                                    ({ranking.eloChange > 0 ? '+' : ''}{ranking.eloChange})
                                  </span>
                                )}
                              </span>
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
      </div>
    );
  }

  return null;
};

export default MultiplayerGame;
