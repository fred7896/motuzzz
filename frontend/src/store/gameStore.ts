import { create } from 'zustand';
import {
  Game,
  GameMode,
  GridState,
  KeyboardState,
  TileState,
  KeyState,
  Attempt,
  LetterResult,
} from '@/types';
import { practiceService } from '@/services/practice.service';

// Game configuration
const DEFAULT_WORD_LENGTH = 5;
const MAX_ATTEMPTS = 6;

// Game state interface
interface GameState {
  // Current game
  currentGame: Game | null;
  gameId: string | null;
  mode: GameMode | null;
  status: 'waiting' | 'in_progress' | 'completed' | 'cancelled';

  // Word configuration
  wordLength: number;
  maxAttempts: number;
  firstLetter: string | null;

  // Grid state
  grid: GridState;

  // Keyboard state
  keyboard: KeyboardState;

  // Word & guessing
  targetWord: string | null;
  currentGuess: string;
  attempts: Attempt[];

  // Game progress
  isGameOver: boolean;
  isWinner: boolean;
  isEliminated: boolean;

  // Multi-word progress
  wordsFound: number;
  totalWords: number;
  currentWordIndex: number;

  // Previous words history (for multi-word games)
  previousWordsHistory: Array<{
    wordIndex: number;
    guesses: string[];
    results: Array<Array<'correct' | 'present' | 'absent'>>;
    wordLength: number;
    found: boolean;
  }>;

  // Track correctly placed letters from previous attempts
  correctLetters: Record<number, string>;

  // Loading & errors
  isLoading: boolean;
  error: string | null;

  // Animation states
  isRevealing: boolean;
  revealingRow: number | null;

  // Transition state
  isTransitioning: boolean;
}

// Game actions interface
interface GameActions {
  // Game management
  initGame: (mode: GameMode, gameId?: string, wordLength?: number, maxAttempts?: number, firstLetter?: string) => void;
  setGame: (game: Game) => void;
  resetGame: () => void;
  endGame: (won: boolean) => void;

  // Guessing
  addLetter: (letter: string) => void;
  removeLetter: () => void;
  submitGuess: () => Attempt | null;
  processGuessResult: (result: LetterResult[]) => void;

  // Grid & keyboard
  updateGrid: (grid: GridState) => void;
  updateKeyboard: (letter: string, state: KeyState) => void;

  // Animation
  setRevealing: (revealing: boolean, row?: number) => void;

  // Multi-word management
  saveCurrentWordToHistory: (found: boolean) => void;
  clearHistory: () => void;

  // Loading & errors
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;

  // Transition
  setTransitioning: (transitioning: boolean) => void;
}

// Combined store type
type GameStore = GameState & GameActions;

// Create empty grid with dynamic word length and max attempts
const createEmptyGrid = (wordLength: number = DEFAULT_WORD_LENGTH, maxAttempts: number = MAX_ATTEMPTS, firstLetter?: string): GridState => ({
  rows: Array(maxAttempts)
    .fill(null)
    .map((_, rowIndex) => ({
      tiles: Array(wordLength)
        .fill(null)
        .map((_, tileIndex) => {
          // Pre-fill the first letter of the first row if provided
          if (rowIndex === 0 && tileIndex === 0 && firstLetter) {
            return {
              letter: firstLetter.toUpperCase(),
              state: 'filled' as TileState,
              isAnimating: false,
            };
          }
          return {
            letter: '',
            state: 'empty' as TileState,
            isAnimating: false,
          };
        }),
      submitted: false,
    })),
  currentRow: 0,
  currentTile: firstLetter ? 1 : 0, // Start at position 1 if first letter is pre-filled
});

// Create empty keyboard
const createEmptyKeyboard = (): KeyboardState => {
  const keys: Record<string, KeyState> = {};
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').forEach((key) => {
    keys[key] = 'unused';
  });
  return { keys };
};

// Initial state
const initialState: GameState = {
  currentGame: null,
  gameId: null,
  mode: null,
  status: 'waiting',
  wordLength: DEFAULT_WORD_LENGTH,
  maxAttempts: MAX_ATTEMPTS,
  firstLetter: null,
  grid: createEmptyGrid(),
  keyboard: createEmptyKeyboard(),
  targetWord: null,
  currentGuess: '',
  attempts: [],
  isGameOver: false,
  isWinner: false,
  isEliminated: false,
  wordsFound: 0,
  totalWords: 1,
  currentWordIndex: 0,
  previousWordsHistory: [],
  correctLetters: {},
  isLoading: false,
  error: null,
  isRevealing: false,
  revealingRow: null,
  isTransitioning: false,
};

// Create game store
export const useGameStore = create<GameStore>()((set, get) => ({
  ...initialState,

  /**
   * Initialize a new game
   */
  initGame: (mode: GameMode, gameId?: string, wordLength?: number, maxAttempts?: number, firstLetter?: string) => {
    // Generate target word for practice mode
    // For daily mode, word will be set later after fetching from backend
    const targetWord = mode === 'practice' ? practiceService.generateRandomWord(wordLength) : null;
    const finalWordLength = wordLength || targetWord?.length || DEFAULT_WORD_LENGTH;
    const finalMaxAttempts = maxAttempts || MAX_ATTEMPTS;
    const finalFirstLetter = firstLetter || (targetWord ? targetWord[0] : null);

    // Preserve totalWords and wordsFound if already set (for multi-word games)
    const { totalWords, wordsFound, currentWordIndex, previousWordsHistory } = get();

    set({
      ...initialState,
      mode,
      gameId: gameId || null,
      targetWord,
      wordLength: finalWordLength,
      maxAttempts: finalMaxAttempts,
      firstLetter: finalFirstLetter,
      status: 'in_progress',
      grid: createEmptyGrid(finalWordLength, finalMaxAttempts, finalFirstLetter || undefined),
      keyboard: createEmptyKeyboard(),
      currentGuess: finalFirstLetter || '',
      // Preserve multi-word state
      totalWords: totalWords > 1 ? totalWords : 1,
      wordsFound: wordsFound,
      currentWordIndex: currentWordIndex,
      previousWordsHistory: previousWordsHistory,
    });
  },

  /**
   * Set game data from server
   */
  setGame: (game: Game) => {
    set({
      currentGame: game,
      gameId: game.id,
      mode: game.mode,
      status: game.status,
    });
  },

  /**
   * Reset game to initial state
   */
  resetGame: () => {
    const { wordLength, maxAttempts, firstLetter, totalWords, wordsFound, currentWordIndex, previousWordsHistory } = get();
    set({
      ...initialState,
      wordLength,
      maxAttempts,
      firstLetter,
      grid: createEmptyGrid(wordLength, maxAttempts, firstLetter || undefined),
      keyboard: createEmptyKeyboard(),
      currentGuess: firstLetter || '',
      // Preserve multi-word state
      totalWords,
      wordsFound,
      currentWordIndex,
      previousWordsHistory,
    });
  },

  /**
   * End the game
   */
  endGame: (won: boolean) => {
    set({
      isGameOver: true,
      isWinner: won,
      status: 'completed',
    });
  },

  /**
   * Add a letter to current guess
   */
  addLetter: (letter: string) => {
    const { grid, currentGuess, isGameOver, isRevealing, wordLength, firstLetter } = get();
    console.log(currentGuess.length, wordLength)

    if (isGameOver || isRevealing) return;
    if (currentGuess.length >= wordLength) return;

    const { currentRow, currentTile } = grid;

    // Check if we're trying to modify the first letter when it's locked
    if (currentTile === 0 && firstLetter && grid.rows[currentRow].tiles[0].letter === firstLetter) {
      // Cannot modify the first letter if it's pre-filled
      return;
    }

    const newGuess = currentGuess + letter.toUpperCase();

    // Update grid - allow overwriting any letter except the locked first letter
    const newGrid = { ...grid };
    newGrid.rows = [...grid.rows];
    newGrid.rows[currentRow] = {
      ...grid.rows[currentRow],
      tiles: grid.rows[currentRow].tiles.map((tile, i) =>
        i === currentTile
          ? { ...tile, letter: letter.toUpperCase(), state: 'filled' as TileState }
          : tile
      ),
    };

    // Always advance to next position sequentially
    newGrid.currentTile = currentTile + 1;

    set({
      currentGuess: newGuess,
      grid: newGrid,
    });
  },

  /**
   * Remove last letter from current guess
   */
  removeLetter: () => {
    const { grid, currentGuess, isGameOver, isRevealing, firstLetter } = get();

    if (isGameOver || isRevealing) return;
    if (currentGuess.length === 0) return;

    const { currentRow, currentTile } = grid;

    // Check if we're trying to remove the first letter when it's locked
    if (currentTile - 1 === 0 && firstLetter && grid.rows[currentRow].tiles[0].letter === firstLetter) {
      return;
    }

    const newGuess = currentGuess.slice(0, -1);

    // Update grid - simple sequential removal
    const newGrid = { ...grid };
    newGrid.rows = [...grid.rows];
    newGrid.rows[currentRow] = {
      ...grid.rows[currentRow],
      tiles: grid.rows[currentRow].tiles.map((tile, i) =>
        i === currentTile - 1
          ? { ...tile, letter: '', state: 'empty' as TileState }
          : tile
      ),
    };
    newGrid.currentTile = currentTile - 1;

    set({
      currentGuess: newGuess,
      grid: newGrid,
    });
  },

  /**
   * Submit current guess
   */
  submitGuess: (): Attempt | null => {
    const { grid, currentGuess, attempts, isGameOver, isRevealing, wordLength } = get();

    if (isGameOver || isRevealing) return null;
    if (currentGuess.length !== wordLength) return null;

    // Create attempt object (result will be filled by server)
    const attempt: Attempt = {
      word: currentGuess,
      result: [],
      timestamp: new Date().toISOString(),
    };

    // Mark row as submitted
    const newGrid = { ...grid };
    newGrid.rows = [...grid.rows];
    newGrid.rows[grid.currentRow] = {
      ...grid.rows[grid.currentRow],
      submitted: true,
    };

    set({
      grid: newGrid,
      attempts: [...attempts, attempt],
      isRevealing: true,
      revealingRow: grid.currentRow,
    });

    return attempt;
  },

  /**
   * Process guess result from server
   */
  processGuessResult: (result: LetterResult[]) => {
    const { grid, keyboard, attempts, wordLength, firstLetter } = get();
    const currentRow = grid.currentRow;

    // Update grid with results
    const newGrid = { ...grid };
    newGrid.rows = [...grid.rows];
    newGrid.rows[currentRow] = {
      ...grid.rows[currentRow],
      tiles: grid.rows[currentRow].tiles.map((tile, i) => ({
        ...tile,
        state: result[i]?.state || tile.state,
        isAnimating: true,
      })),
    };

    // Collect all correctly placed letters from all previous attempts
    const correctLetters: Record<number, string> = {};

    // Check current attempt for correct letters
    result.forEach(({ letter, state, position }) => {
      if (state === 'correct') {
        correctLetters[position] = letter;
      }
    });

    // Check previous attempts for correct letters
    grid.rows.forEach((row, rowIndex) => {
      if (rowIndex < currentRow && row.submitted) {
        row.tiles.forEach((tile, tileIndex) => {
          if (tile.state === 'correct' && tile.letter) {
            correctLetters[tileIndex] = tile.letter;
          }
        });
      }
    });

    // Pre-fill the next row with correct letters from previous attempts
    const nextRow = currentRow + 1;
    if (nextRow < newGrid.rows.length) {
      const nextRowTiles = newGrid.rows[nextRow].tiles.map((tile, tileIndex) => {
        // If this position has a correct letter from previous attempts, pre-fill it
        if (correctLetters[tileIndex]) {
          return {
            letter: correctLetters[tileIndex],
            state: 'empty' as TileState,  // Use 'empty' to allow modification
            isAnimating: false,
          };
        }
        return tile;
      });

      newGrid.rows[nextRow] = {
        ...newGrid.rows[nextRow],
        tiles: nextRowTiles,
      };
    }

    newGrid.currentRow = nextRow;

    // Always start at position 1 if first letter exists
    newGrid.currentTile = firstLetter ? 1 : 0;

    // Update keyboard
    const newKeyboard = { ...keyboard };
    newKeyboard.keys = { ...keyboard.keys };

    result.forEach(({ letter, state }) => {
      const currentState = newKeyboard.keys[letter];
      // Only update if new state is "better" (correct > present > absent > unused)
      if (
        state === 'correct' ||
        (state === 'present' && currentState !== 'correct') ||
        (state === 'absent' && currentState === 'unused')
      ) {
        newKeyboard.keys[letter] = state as KeyState;
      }
    });

    // Update last attempt with result
    const newAttempts = [...attempts];
    if (newAttempts.length > 0) {
      newAttempts[newAttempts.length - 1] = {
        ...newAttempts[newAttempts.length - 1],
        result,
      };
    }

    // Build current guess - only include letters up to current tile position
    // Don't include pre-filled letters that come after the current cursor position
    let newCurrentGuess = '';
    if (nextRow < newGrid.rows.length) {
      // Only include letters from position 0 to currentTile-1
      // This ensures we don't count pre-filled letters that the user hasn't typed yet
      for (let i = 0; i < newGrid.currentTile; i++) {
        const tile = newGrid.rows[nextRow].tiles[i];
        if (tile.letter) {
          newCurrentGuess += tile.letter;
        }
      }
    }

    // Check for win
    const isWin = result.every((r) => r.state === 'correct');
    const { maxAttempts } = get();
    const isLoss = !isWin && nextRow >= maxAttempts;

    set({
      grid: newGrid,
      keyboard: newKeyboard,
      attempts: newAttempts,
      currentGuess: newCurrentGuess,
      isRevealing: false,
      revealingRow: null,
      isGameOver: isWin || isLoss,
      isWinner: isWin,
      status: isWin || isLoss ? 'completed' : 'in_progress',
    });
  },

  /**
   * Update grid state
   */
  updateGrid: (grid: GridState) => {
    set({ grid });
  },

  /**
   * Update keyboard key state
   */
  updateKeyboard: (letter: string, state: KeyState) => {
    const { keyboard } = get();
    set({
      keyboard: {
        keys: {
          ...keyboard.keys,
          [letter]: state,
        },
      },
    });
  },

  /**
   * Set revealing animation state
   */
  setRevealing: (revealing: boolean, row?: number) => {
    set({
      isRevealing: revealing,
      revealingRow: row ?? null,
    });
  },

  /**
   * Set loading state
   */
  setLoading: (loading: boolean) => {
    set({ isLoading: loading });
  },

  /**
   * Set error
   */
  setError: (error: string | null) => {
    set({ error });
  },

  /**
   * Clear error
   */
  clearError: () => {
    set({ error: null });
  },

  /**
   * Save current word state to history (when moving to next word)
   */
  saveCurrentWordToHistory: (found: boolean) => {
    const { grid, currentWordIndex, wordLength, previousWordsHistory } = get();

    // Extract guesses and results from current grid
    const guesses: string[] = [];
    const results: Array<Array<'correct' | 'present' | 'absent'>> = [];

    grid.rows.forEach(row => {
      if (row.submitted) {
        const guess = row.tiles.map(t => t.letter).join('');
        const result = row.tiles.map(t => {
          if (t.state === 'correct') return 'correct';
          if (t.state === 'present') return 'present';
          return 'absent';
        }) as Array<'correct' | 'present' | 'absent'>;

        guesses.push(guess);
        results.push(result);
      }
    });

    // Add to history
    const newHistory = [
      ...previousWordsHistory,
      {
        wordIndex: currentWordIndex,
        guesses,
        results,
        wordLength,
        found,
      }
    ];

    set({ previousWordsHistory: newHistory });
  },

  /**
   * Clear history
   */
  clearHistory: () => {
    set({ previousWordsHistory: [] });
  },

  /**
   * Set transitioning state
   */
  setTransitioning: (transitioning: boolean) => {
    set({ isTransitioning: transitioning });
  },
}));

// Selectors
export const selectCurrentGame = (state: GameStore) => state.currentGame;
export const selectGrid = (state: GameStore) => state.grid;
export const selectKeyboard = (state: GameStore) => state.keyboard;
export const selectIsGameOver = (state: GameStore) => state.isGameOver;
export const selectIsWinner = (state: GameStore) => state.isWinner;
export const selectAttempts = (state: GameStore) => state.attempts;
export const selectIsRevealing = (state: GameStore) => state.isRevealing;

export default useGameStore;
