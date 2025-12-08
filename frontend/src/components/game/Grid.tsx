import React from 'react';
import { Tile } from './Tile';
import { GridState } from '@/types';
import './Grid.less';

// New interface for the Grid component
interface GridPropsNew {
  guesses: string[];
  currentGuess: string;
  results: Array<Array<'correct' | 'present' | 'absent'>>;
  maxAttempts?: number;
  wordLength?: number;
  revealingRow?: number;
}

// Legacy interface for backward compatibility
interface GridPropsLegacy {
  grid: GridState;
  isRevealing: boolean;
}

type GridProps = GridPropsNew | GridPropsLegacy;

// Type guard to check if using legacy props
function isLegacyProps(props: GridProps): props is GridPropsLegacy {
  return 'grid' in props;
}

// Convert TileState to status
function mapTileState(state: string): 'correct' | 'present' | 'absent' | 'empty' | 'current' {
  switch (state) {
    case 'correct':
      return 'correct';
    case 'present':
      return 'present';
    case 'absent':
      return 'absent';
    case 'filled':
      return 'current';
    default:
      return 'empty';
  }
}

export const Grid: React.FC<GridProps> = (props) => {
  // Handle legacy props format
  if (isLegacyProps(props)) {
    const { grid, isRevealing } = props;
    
    // Get word length from the first row's tiles count
    const wordLength = grid.rows[0]?.tiles.length || 5;
    
    // Dynamic grid style for varying word lengths
    const rowStyle = {
      gridTemplateColumns: `repeat(${wordLength}, 1fr)`,
    };
    
    return (
      <div className="grid">
        {grid.rows.map((row, rowIndex) => (
          <div
            key={rowIndex}
            className={`grid__row ${row.submitted ? 'grid__row--submitted' : ''}`}
            style={rowStyle}
          >
            {row.tiles.map((tile, tileIndex) => (
              <Tile
                key={tileIndex}
                letter={tile.letter}
                status={mapTileState(tile.state)}
                delay={tileIndex * 150}
                isRevealing={isRevealing && row.submitted && rowIndex === grid.currentRow - 1}
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  // Handle new props format
  const { 
    guesses, 
    currentGuess, 
    results,
    maxAttempts = 6,
    wordLength = 5,
    revealingRow = -1
  } = props;
  
  const empties = maxAttempts - guesses.length - (currentGuess !== undefined ? 1 : 0);

  // Dynamic grid style for varying word lengths
  const rowStyle = {
    gridTemplateColumns: `repeat(${wordLength}, 1fr)`,
  };

  return (
    <div className="grid">
      {/* Previous guesses */}
      {guesses.map((guess, i) => (
        <div key={i} className="grid__row grid__row--submitted" style={rowStyle}>
          {guess.split('').map((letter, j) => (
            <Tile
              key={j}
              letter={letter}
              status={results[i]?.[j] || 'absent'}
              delay={j * 150}
              isRevealing={i === revealingRow}
            />
          ))}
        </div>
      ))}

      {/* Current row */}
      {guesses.length < maxAttempts && (
        <div className="grid__row grid__row--current" style={rowStyle}>
          {currentGuess.split('').map((letter, i) => (
            <Tile key={i} letter={letter} status="current" />
          ))}
          {Array.from({ length: wordLength - currentGuess.length }).map((_, i) => (
            <Tile key={i + currentGuess.length} letter="" status="empty" />
          ))}
        </div>
      )}

      {/* Empty rows */}
      {Array.from({ length: Math.max(0, empties - 1) }).map((_, i) => (
        <div key={`empty-${i}`} className="grid__row grid__row--empty" style={rowStyle}>
          {Array.from({ length: wordLength }).map((_, j) => (
            <Tile key={j} letter="" status="empty" />
          ))}
        </div>
      ))}
    </div>
  );
};

export default Grid;