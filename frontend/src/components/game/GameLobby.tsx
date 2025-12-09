import { useState, useEffect } from 'react';
import { Game, Player } from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore } from '@/store/uiStore';
import './GameLobby.less';

interface GameLobbyProps {
  game: Game;
  players: Player[];
  onStartGame: () => void;
}

const GameLobby = ({ game, players, onStartGame }: GameLobbyProps) => {
  const { user } = useAuth();
  const { addToast } = useUIStore();
  const [copied, setCopied] = useState(false);

  const isHost = user?.id === game.hostId;
  const shareUrl = `${window.location.origin}/game/${game.id}`;

  // Debug logs
  useEffect(() => {
    console.log('[GameLobby] Debug info:', {
      userId: user?.id,
      gameHostId: game.hostId,
      isHost,
      game,
      players,
    });
  }, [user, game, isHost, players]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      addToast('Lien copié !', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      addToast('Erreur lors de la copie du lien', 'error');
    }
  };

  const handleShareClick = () => {
    if (navigator.share) {
      navigator
        .share({
          title: 'Rejoins ma partie Wordle !',
          text: 'Viens jouer avec moi !',
          url: shareUrl,
        })
        .catch(() => {
          // User cancelled or error, fallback to copy
          handleCopyLink();
        });
    } else {
      handleCopyLink();
    }
  };

  return (
    <div className="game-lobby">
      <div className="lobby-header">
        <h1>Salle d'attente</h1>
        <div className="game-info">
          <span className="info-item">
            <strong>Mode:</strong> Quick
          </span>
          <span className="info-item">
            <strong>Longueur:</strong> {game.wordLength} lettres
          </span>
          <span className="info-item">
            <strong>Tentatives:</strong> {game.maxAttempts}
          </span>
        </div>
      </div>

      <div className="lobby-content">
        <div className="share-section">
          <h2>Inviter des joueurs</h2>
          <div className="share-link-container">
            <input
              type="text"
              value={shareUrl}
              readOnly
              className="share-link-input"
              onClick={(e) => e.currentTarget.select()}
            />
            <button
              className="btn-copy"
              onClick={handleCopyLink}
              title="Copier le lien"
            >
              {copied ? '✓ Copié' : '📋 Copier'}
            </button>
            <button
              className="btn-share"
              onClick={handleShareClick}
              title="Partager"
            >
              📤 Partager
            </button>
          </div>
        </div>

        <div className="players-section">
          <h2>Joueurs ({players.length})</h2>
          <div className="players-list">
            {players.length === 0 ? (
              <p className="no-players">En attente de joueurs...</p>
            ) : (
              players.map((player) => (
                <div key={player.id} className="player-item">
                  <div className="player-avatar">
                    {player.avatar ? (
                      <img src={player.avatar} alt={player.username} />
                    ) : (
                      <div className="avatar-placeholder">
                        {player.username.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="player-info">
                    <span className="player-name">{player.username}</span>
                    {player.id === game.hostId && (
                      <span className="host-badge">Hôte</span>
                    )}
                  </div>
                  {player.isOnline !== undefined && (
                    <div className={`status-indicator ${player.isOnline ? 'online' : 'offline'}`} />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="lobby-actions">
        {isHost ? (
          <button
            className="btn-start-game"
            onClick={onStartGame}
            disabled={players.length === 0}
          >
            {players.length === 0
              ? 'En attente de joueurs...'
              : `Lancer la partie (${players.length} joueur${players.length > 1 ? 's' : ''})`
            }
          </button>
        ) : (
          <div className="waiting-host">
            <div className="waiting-spinner"></div>
            <p>En attente que l'hôte lance la partie...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default GameLobby;
