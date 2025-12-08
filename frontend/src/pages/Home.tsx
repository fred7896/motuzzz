import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore } from '@/store/uiStore';
import './Home.less';

const Home = () => {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const { openModal } = useUIStore();

  const handlePlayDaily = () => {
    navigate('/game?mode=daily');
  };

  const handlePlayPractice = () => {
    const randomLength = Math.floor(Math.random() * 7) + 4; // Random length between 4 and 10
    console.log('[Home] handlePlayPractice called, random length:', randomLength);
    navigate(`/game?mode=practice&length=${randomLength}`);
  };

  const handlePlayMultiplayer = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    openModal('createGame');
  };

  const handleJoinGame = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    openModal('joinGame');
  };

  return (
    <div className="home-page">
      <div className="home-hero">
        <h1 className="home-title">Motuzzz</h1>
      </div>

      <div className="home-actions">
        <div className="game-modes">
          <button 
            className="mode-button mode-daily" 
            onClick={handlePlayDaily}
          >
            <span className="mode-icon">📅</span>
            <span className="mode-label">Defi du jour</span>
            <span className="mode-description">
              Un nouveau mot chaque jour
            </span>
          </button>

          <button 
            className="mode-button mode-practice" 
            onClick={handlePlayPractice}
          >
            <span className="mode-icon">🎯</span>
            <span className="mode-label">Practice</span>
            <span className="mode-description">
              Mots aléatoires illimités
            </span>
          </button>

          <button 
            className="mode-button mode-multiplayer" 
            onClick={handlePlayMultiplayer}
          >
            <span className="mode-icon">👥</span>
            <span className="mode-label">Le Multi</span>
            <span className="mode-description">
              Parties entre amis
            </span>
          </button>
        </div>

        {isAuthenticated ? (
          <div className="quick-actions">
            <button 
              className="action-button join-button"
              onClick={handleJoinGame}
            >
              Joindre une partie
            </button>
            <button 
              className="action-button leaderboard-button"
              onClick={() => navigate('/leaderboard')}
            >
              Classement
            </button>
          </div>
        ) : (
          <div className="auth-prompt">
            <p>Inscris-toi pour jouer au multi et suivre tes stats</p>
            <div className="auth-buttons">
              <button 
                className="auth-button login"
                onClick={() => navigate('/login')}
              >
                Se connecter
              </button>
              <button 
                className="auth-button register"
                onClick={() => navigate('/register')}
              >
                S'inscrire
              </button>
            </div>
          </div>
        )}
      </div>

      {user && (
        <div className="user-stats-preview">
          <h3>Tes Stats</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <span className="stat-value">{user.stats?.gamesPlayed || 0}</span>
              <span className="stat-label">Joué(s)</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{user.stats?.winRate || 0}%</span>
              <span className="stat-label">Win Rate</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{user.stats?.currentStreak || 0}</span>
              <span className="stat-label">Série en cours</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{user.stats?.maxStreak || 0}</span>
              <span className="stat-label">Meilleure série</span>
            </div>
          </div>
        </div>
      )}

      <div className="home-footer">
        {/* <button 
          className="help-button"
          onClick={() => openModal('help')}
        >
          Comment jouer ?
        </button> */}
      </div>
    </div>
  );
};

export default Home;