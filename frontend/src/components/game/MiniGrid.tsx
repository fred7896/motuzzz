import React from 'react';
import { Tile } from './Tile';
import './MiniGrid.less';

interface MiniGridProps {
  guesses: string[];
  results: Array<Array<'correct' | 'present' | 'absent'>>;
  wordLength: number;
  maxAttempts: number;
  label?: string;
}

export const MiniGrid: React.FC<MiniGridProps> = ({
  guesses,
  results,
  wordLength,
  maxAttempts,
  label
}) => {
  const rowStyle = {
    gridTemplateColumns: `repeat(${wordLength}, 28px)`,
  };

  return (
    <div className="mini-grid">
      {label && <div className="mini-grid__label">{label}</div>}
      <div className="mini-grid__content">
        {guesses.map((guess, i) => (
          <div key={i} className="mini-grid__row" style={rowStyle}>
            {guess.split('').map((letter, j) => (
              <Tile
                key={j}
                letter={letter}
                status={results[i]?.[j] || 'absent'}
                delay={0}
                isRevealing={false}
              />
            ))}
          </div>
        ))}

        {/* Empty rows to show remaining attempts */}
        {Array.from({ length: Math.max(0, maxAttempts - guesses.length) }).map((_, i) => (
          <div key={`empty-${i}`} className="mini-grid__row mini-grid__row--empty" style={rowStyle}>
            {Array.from({ length: wordLength }).map((_, j) => (
              <Tile key={j} letter="" status="empty" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default MiniGrid;
