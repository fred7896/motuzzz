import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useGame } from '@/hooks/useGame';
import { useUIStore } from '@/store/uiStore';
import { dailyService } from '@/services/daily.service';
import Grid from '@/components/game/Grid';
import Keyboard from '@/components/game/Keyboard';
import { GameMode } from '@/types';
import './Game.less';

const Game = () => {
  const { gameId } = useParams<{ gameId: string }>();
  const [searchParams] = useSearchParams();
  const mode = (searchParams.get('mode') as GameMode) || 'daily';
  const wordLengthParam = searchParams.get('length');

  const [isInitializing, setIsInitializing] = useState(true);

  const { openModal } = useUIStore();
  const {
    grid,
    keyboard,
    isGameOver,
    isWinner,
    isRevealing,
    isLoading,
    error,
    handleKeyPress,
    startGame,
    clearError,
  } = useGame(gameId);

  // Initialize game on mount
  useEffect(() => {
    const initGame = async () => {
      if (gameId) {
        setIsInitializing(false);
        return;
      }

      let wordLength: number | undefined;
      let firstLetter: string | undefined;

      // For daily mode, fetch word info first to get the word length and first letter
      if (mode === 'daily') {
        const dailyInfo = await dailyService.getDailyWordInfo();
        if (dailyInfo) {
          wordLength = dailyInfo.wordLength;
          firstLetter = dailyInfo.firstLetter;
        }
      } else if (wordLengthParam) {
        // Allow URL parameter to specify word length for practice mode
        wordLength = parseInt(wordLengthParam, 10);
      }

      startGame(mode, undefined, wordLength, undefined, firstLetter);
      setIsInitializing(false);
    };

    initGame();
  }, [gameId, mode, wordLengthParam, startGame]);

  // Show game over modal
  useEffect(() => {
    if (isGameOver) {
      // Delay to allow final animation
      const timer = setTimeout(() => {
        openModal('gameOver', { won: isWinner, mode });
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [isGameOver, isWinner, mode, openModal]);

  // Handle keyboard click
  const handleKeyClick = (key: string) => {
    handleKeyPress(key);
  };

  if (isInitializing || isLoading) {
    return (
      <div className="game-page game-loading">
        <div className="loader-spinner"></div>
        <p>Chargement du jeu...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="game-page game-error">
        <p>{error}</p>
        <button onClick={clearError}>Try Again</button>
      </div>
    );
  }

  return (
    <div className="game-page">
      <div className="game-header">
        <div className="game-mode-badge">{mode}</div>
        {gameId && <div className="game-id">Partie : {gameId}</div>}
      </div>

      <div className="game-board">
        <Grid grid={grid} isRevealing={isRevealing} />
      </div>

      <div className="game-keyboard">
        <Keyboard keyboard={keyboard} onKeyClick={handleKeyClick} />
      </div>
    </div>
  );
};

export default Game;