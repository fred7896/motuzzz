import { useEffect, useCallback } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useUIStore } from '@/store/uiStore';
import { useSocket, useSocketEvent } from './useSocket';
import { SocketEvents } from '@/services/socket';
import { practiceService } from '@/services/practice.service';
import { dailyService } from '@/services/daily.service';
import {
  GameMode,
  GameStatePayload,
  GuessResultPayload,
  PlayerProgressPayload,
  LetterResult,
} from '@/types';

// Keyboard key mappings
const VALID_KEYS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const ENTER_KEY = 'ENTER';
const BACKSPACE_KEY = 'BACKSPACE';

/**
 * Custom hook for game logic and interactions
 * Updated to support async daily mode verification
 */
export const useGame = (gameId?: string) => {
  const { addToast } = useUIStore();
  const { joinGame, leaveGame, submitGuess } = useSocket();
  
  const {
    currentGame,
    mode,
    targetWord,
    grid,
    keyboard,
    currentGuess,
    attempts,
    isGameOver,
    isWinner,
    isRevealing,
    isLoading,
    error,
    initGame,
    setGame,
    resetGame,
    endGame,
    addLetter,
    removeLetter,
    submitGuess: storeSubmitGuess,
    processGuessResult,
    setLoading,
    // setError,
    clearError,
    setTransitioning,
  } = useGameStore();

  // Join game on mount
  useEffect(() => {
    if (gameId) {
      joinGame(gameId);
    }

    return () => {
      if (gameId) {
        leaveGame(gameId);
      }
    };
  }, [gameId, joinGame, leaveGame]);

  // Listen for game state updates
  useSocketEvent<GameStatePayload>(
    SocketEvents.GAME_STATE,
    (payload) => {
      setGame(payload.game);
    },
    [setGame]
  );

  // Listen for guess results
  useSocketEvent<GuessResultPayload>(
    SocketEvents.GUESS_RESULT,
    (payload) => {
      if (payload.attempt?.result) {
        processGuessResult(payload.attempt.result);
        
        // Check if game ended
        if (payload.gameStatus === 'completed') {
          const won = payload.attempt.result.every((r) => r.state === 'correct');
          endGame(won);
          
          if (won) {
            addToast('Congratulations! You won!', 'success');
          } else {
            addToast('Game over! Better luck next time.', 'error');
          }
        }
      }
    },
    [processGuessResult, endGame, addToast]
  );

  // Listen for player progress (multiplayer)
  useSocketEvent<PlayerProgressPayload>(
    SocketEvents.PLAYER_PROGRESS,
    (payload) => {
      // Could update UI to show other players' progress
      console.log('[Game] Player progress:', payload);
    },
    []
  );

  /**
   * Handle guess submission
   */
  const handleSubmit = useCallback(async () => {
    console.log('[useGame] handleSubmit called', {
      isGameOver,
      isRevealing,
      currentGuess,
      wordLength: useGameStore.getState().wordLength,
      mode,
      gameId
    });

    if (isGameOver || isRevealing) {
      console.log('[useGame] handleSubmit blocked: game over or revealing');
      return;
    }

    // Get word length from store
    const { wordLength } = useGameStore.getState();

    // Validate guess length
    if (currentGuess.length !== wordLength) {
      console.log('[useGame] handleSubmit blocked: invalid length', currentGuess.length, wordLength);
      addToast(`Le mot doit faire ${wordLength} lettres`, 'warning');
      return;
    }

    // Practice mode: validate BEFORE submitting to store
    if (mode === 'practice' && targetWord) {
      // Check if word is valid
      if (!practiceService.isValidWord(currentGuess)) {
        addToast('Mot invalide', 'error');
        return;
      }

      // Submit to store (marks row as submitted)
      const attempt = storeSubmitGuess();
      if (!attempt) return;

      // Calculate result locally
      const result = practiceService.compareGuess(attempt.word, targetWord);

      // Convert to LetterResult format expected by processGuessResult
      const letterResults: LetterResult[] = result.statuses.map((state, index) => ({
        letter: attempt.word[index],
        state,
        position: index,
      }));

      // Process the result (updates grid and keyboard)
      processGuessResult(letterResults);

      // Show feedback
      if (result.isCorrect) {
        addToast('Félicitations !', 'success');
      } else if (grid.currentRow >= 5) {
        // Last attempt used (currentRow will be 6 after processing)
        addToast(`Le mot était : ${targetWord}`, 'info');
      }
    } else if (mode === 'daily') {
      // Daily mode: verify with backend
      const attempt = storeSubmitGuess();
      if (!attempt) return;

      try {
        // Call backend to verify the guess
        const result = await dailyService.verifyGuess(attempt.word);

        if (result) {
          // Process the result (updates grid and keyboard)
          processGuessResult(result.result);

          // Show feedback
          if (result.isCorrect) {
            addToast('Félicitations !', 'success');
          } else if (grid.currentRow >= 5) {
            addToast('Dommage ! Revenez demain pour un nouveau mot.', 'info');
          }
        } else {
          addToast('Erreur lors de la vérification', 'error');
        }
      } catch (error) {
        console.error('[useGame] Error verifying daily guess:', error);
        addToast('Erreur lors de la vérification', 'error');
      }
    } else {
      // Multiplayer mode: send to server first for validation
      console.log('[useGame] handleSubmit: Multiplayer mode detected', { gameId });

      if (!gameId) {
        console.error('[useGame] handleSubmit: gameId is missing in multiplayer mode');
        addToast('Erreur: ID de partie manquant', 'error');
        return;
      }

      if (gameId) {
        // Send the current guess to server (don't submit to store yet)
        const guessWord = currentGuess;

        // Set loading state to prevent multiple submissions
        setLoading(true);
        
        console.log('[useGame] Calling submitGuess via socket', { gameId, guessWord });

        submitGuess(gameId, guessWord, (response: any) => {
          console.log('[useGame] Submit guess response:', response);

          setLoading(false);

          if (response.success && response.data?.result) {
            // Word is valid! Now submit to store to mark the row as submitted
            const attempt = storeSubmitGuess();
            if (!attempt) return;

            // Transform backend result (array of states) to LetterResult format
            const letterResults: LetterResult[] = response.data.result.map((state: string, index: number) => ({
              letter: attempt.word[index],
              state: state as 'correct' | 'present' | 'absent',
              position: index,
            }));

            console.log('[useGame] Transformed letter results:', letterResults);

            // Process the result (updates grid and keyboard)
            processGuessResult(letterResults);

            // Check if moving to next word (multi-word mode)
            if (response.data.movedToNextWord) {
              const { wordsFound, totalWords, nextWordLength, nextWordFirstLetter } = response.data;

              // Save current word state to history before resetting
              const { saveCurrentWordToHistory } = useGameStore.getState();
              saveCurrentWordToHistory(true); // true = word was found

              // Update multi-word progress in store
              useGameStore.setState({
                wordsFound,
                totalWords,
                currentWordIndex: response.data.currentWordIndex
              });

              addToast(`Mot ${wordsFound}/${totalWords} trouvé ! Mot suivant : ${nextWordLength} lettres`, 'success');

              // Set transitioning state to true to prevent spectator view flash
              setTransitioning(true);

              // Reset game for next word
              setTimeout(() => {
                resetGame();
                if (gameId && nextWordLength) {
                  const { maxAttempts } = useGameStore.getState();
                  initGame('multiplayer', gameId, nextWordLength, maxAttempts, nextWordFirstLetter);
                }
                // Reset transitioning state
                setTransitioning(false);
              }, 2000); // 2 secondes de pause entre les mots
            }
            // Check if all words found (game completed)
            else if (response.data.found) {
              addToast('Félicitations ! Vous avez trouvé tous les mots !', 'success');
              endGame(true);
            }
            // Check if eliminated
            else if (response.data.attemptsRemaining === 0) {
              // Save current word state to history (not found)
              const { saveCurrentWordToHistory } = useGameStore.getState();
              saveCurrentWordToHistory(false); // false = word was not found

              // Mark player as eliminated in store
              useGameStore.setState({ isEliminated: true });
              addToast('Vous avez été éliminé. Vous pouvez observer les autres joueurs.', 'info');
              // Don't call endGame - player can still spectate
            }
          } else {
            // Word is invalid - show error but DON'T submit to store
            // User can delete letters and try again
            addToast(response.error || 'Mot invalide', 'error');
          }
        });
      }
    }
  }, [isGameOver, isRevealing, currentGuess, mode, targetWord, grid.currentRow, storeSubmitGuess, submitGuess, gameId, processGuessResult, addToast, setLoading, endGame, resetGame, initGame]);

  /**
   * Handle keyboard input
   */
  const handleKeyPress = useCallback(
    (key: string) => {
      if (isGameOver || isRevealing) return;

      const upperKey = key.toUpperCase();

      if (upperKey === ENTER_KEY) {
        handleSubmit();
      } else if (upperKey === BACKSPACE_KEY || upperKey === 'DELETE') {
        removeLetter();
      } else if (VALID_KEYS.includes(upperKey) && upperKey.length === 1) {
        addLetter(upperKey);
      }
    },
    [isGameOver, isRevealing, addLetter, removeLetter, handleSubmit]
  );

  /**
   * Start a new game
   */
  const startGame = useCallback(
    (mode: GameMode, newGameId?: string, wordLength?: number, maxAttempts?: number, firstLetter?: string) => {
      resetGame();
      initGame(mode, newGameId, wordLength, maxAttempts, firstLetter);

      if (newGameId) {
        joinGame(newGameId);
      }
    },
    [resetGame, initGame, joinGame]
  );

  /**
   * Handle physical keyboard events
   */
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Ignore if typing in an input field
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      // Prevent default for game keys
      if (
        VALID_KEYS.includes(event.key.toUpperCase()) ||
        event.key === 'Enter' ||
        event.key === 'Backspace'
      ) {
        event.preventDefault();
        handleKeyPress(event.key);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [handleKeyPress]);

  return {
    // Game state
    currentGame,
    grid,
    keyboard,
    currentGuess,
    attempts,
    isGameOver,
    isWinner,
    isRevealing,
    isLoading,
    error,
    
    // Actions
    handleKeyPress,
    handleSubmit,
    startGame,
    resetGame,
    addLetter,
    removeLetter,
    
    // Utils
    clearError,
  };
};

/**
 * Hook for virtual keyboard
 */
export const useVirtualKeyboard = () => {
  const { handleKeyPress } = useGame();
  const { keyboard } = useGameStore();

  const onKeyClick = useCallback(
    (key: string) => {
      handleKeyPress(key);
    },
    [handleKeyPress]
  );

  return {
    keyboard,
    onKeyClick,
  };
};

export default useGame;