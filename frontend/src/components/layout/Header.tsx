// import { Link, useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUIStore } from '@/store/uiStore';

const Header = () => {
  // TODO: remove unused variable
  // const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  // TODO: remove unused variable
  // const { openModal, toggleTheme, theme } = useUIStore();
  const { toggleTheme, theme } = useUIStore();

  const handleLogout = async () => {
    await logout();
  };

  return (
    <header className="header">
      <div className="header-left">
        <Link to="/" className="header-logo">
          Motuzzz
        </Link>
      </div>

      <div className="header-center">
        <nav className="header-nav">
          <Link to="/" className="nav-link">Home</Link>
          <Link to="/game" className="nav-link">Jouer</Link>
          {/* <Link to="/leaderboard" className="nav-link">Classement</Link> */}
        </nav>
      </div>

      <div className="header-right">
        <button 
          className="header-icon-button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>

        {/* <button 
          className="header-icon-button"
          onClick={() => openModal('help')}
          aria-label="Help"
        >
          ❓
        </button> */}

        {/* <button 
          className="header-icon-button"
          onClick={() => openModal('statistics')}
          aria-label="Statistics"
        >
          📊
        </button> */}

        {/* <button 
          className="header-icon-button"
          onClick={() => openModal('settings')}
          aria-label="Settings"
        >
          ⚙️
        </button> */}

        {isAuthenticated ? (
          <div className="header-user">
            <Link to="/profile" className="user-avatar-link">
              <span className="user-avatar">
                {user?.username?.charAt(0).toUpperCase()}
              </span>
            </Link>
            <button 
              className="logout-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        ) : (
          <div className="header-auth">
            <Link to="/login" className="auth-link login">
              Se connecter
            </Link>
            <Link to="/register" className="auth-link register">
              S'inscrire
            </Link>
          </div>
        )}
      </div>
    </header>
  );
};

export default Header;