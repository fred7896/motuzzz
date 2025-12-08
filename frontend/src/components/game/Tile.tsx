import React from 'react';
import './Tile.less';

interface TileProps {
  letter: string;
  status?: 'correct' | 'present' | 'absent' | 'empty' | 'current';
  delay?: number;
  isRevealing?: boolean;
}

export const Tile: React.FC<TileProps> = ({ 
  letter, 
  status = 'empty', 
  delay = 0,
  isRevealing = false 
}) => {
  const classNames = [
    'tile',
    `tile--${status}`,
    isRevealing ? 'tile--revealing' : '',
    letter && status === 'current' ? 'tile--pop' : ''
  ].filter(Boolean).join(' ');

  return (
    <div 
      className={classNames}
      style={{ animationDelay: isRevealing ? `${delay}ms` : '0ms' }}
    >
      <div className="tile__front">{letter}</div>
      <div className="tile__back">{letter}</div>
    </div>
  );
};

export default Tile;