import React from 'react';
import { Player } from '@/types';
import './PlayersList.less';

interface PlayersListProps {
  players: Player[];
  currentUserId: string;
  showAttempts?: boolean;
  showTime?: boolean;
  compact?: boolean;
}

export const PlayersList: React.FC<PlayersListProps> = ({ 
  players, 
  currentUserId,
  showAttempts = false,
  showTime = false,
  compact = false
}) => {
  // Sort players: finished first, then by time/attempts
  const sortedPlayers = [...players].sort((a, b) => {
    if (a.found && !b.found) return -1;
    if (!a.found && b.found) return 1;
    if (a.found && b.found) {
      // Both finished - sort by time or attempts
      if (showTime && a.time !== undefined && b.time !== undefined) {
        return a.time - b.time;
      }
      if (showAttempts && a.attempts !== undefined && b.attempts !== undefined) {
        return a.attempts - b.attempts;
      }
    }
    return 0;
  });

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className={`players-list ${compact ? 'players-list--compact' : ''}`}>
      <h3 className="players-list__title">
        <span className="players-list__title-icon">👥</span>
        Joueurs ({players.length})
      </h3>
      <div className="players-list__items">
        {sortedPlayers.map((player, index) => {
          const isCurrentUser = player.id === currentUserId;
          const avatarSrc = player.avatarUrl || player.avatar || '/default-avatar.png';
          
          return (
            <div 
              key={player.id} 
              className={`
                player-item 
                ${isCurrentUser ? 'player-item--you' : ''}
                ${player.found ? 'player-item--finished' : ''}
                ${player.isOnline === false ? 'player-item--offline' : ''}
              `.trim()}
            >
              {/* Rank badge for finished players */}
              {player.found && (
                <span className="player-item__rank">
                  {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                </span>
              )}
              
              {/* Avatar */}
              <div className="player-item__avatar-wrapper">
                <img 
                  src={avatarSrc} 
                  alt={player.username}
                  className="player-item__avatar"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/default-avatar.png';
                  }}
                />
                {player.isOnline !== undefined && (
                  <span className={`player-item__status-dot ${player.isOnline ? 'player-item__status-dot--online' : 'player-item__status-dot--offline'}`} />
                )}
              </div>
              
              {/* Player info */}
              <div className="player-item__info">
                <span className="player-item__name">
                  {player.username}
                  {isCurrentUser && <span className="player-item__you-badge">(Vous)</span>}
                </span>
                
                <div className="player-item__meta">
                  {player.found && (
                    <span className="player-item__status player-item__status--finished">
                      ✓ Terminé
                    </span>
                  )}
                  
                  {showAttempts && player.attempts !== undefined && (
                    <span className="player-item__attempts">
                      {player.attempts} essai{player.attempts > 1 ? 's' : ''}
                    </span>
                  )}
                  
                  {showTime && player.time !== undefined && (
                    <span className="player-item__time">
                      {formatTime(player.time)}
                    </span>
                  )}
                  
                  {!player.found && player.attempts !== undefined && player.attempts > 0 && (
                    <span className="player-item__progress">
                      {player.attempts}/6 essais
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PlayersList;