import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { apiMethods } from '@/services/api';
// TODO: remove unused import
// import { UserProfile, GameResult } from '@/types';
import { UserProfile } from '@/types';
// TODO: remove unused import
// import { formatDate, getInitials, getAvatarColor, formatPercentage } from '@/utils/helpers';
import { formatDate, getInitials, getAvatarColor } from '@/utils/helpers';
import './Profile.less';

const Profile = () => {
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isOwnProfile = !userId || userId === currentUser?.id;

  // Default stats when not provided by API
  const defaultStats = {
    gamesPlayed: 0,
    gamesWon: 0,
    winRate: 0,
    currentStreak: 0,
    maxStreak: 0,
    averageAttempts: 0,
    averageTime: 0.9
  };

  useEffect(() => {
    const fetchProfile = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const endpoint = isOwnProfile ? '/auth/me' : `/users/${userId}`;
        const data = await apiMethods.get<{ user?: UserProfile } | UserProfile>(endpoint);
        
        // Handle wrapped response from /auth/me endpoint
        const userData = 'user' in data && data.user ? data.user : data as UserProfile;
        
        // Ensure stats exist with defaults
        const profileWithStats: UserProfile = {
          ...userData,
          stats: userData.stats || defaultStats,
          achievements: userData.achievements || [],
          recentGames: userData.recentGames || [],
        };
        
        setProfile(profileWithStats);
      } catch (err) {
        setError('Failed to load profile');
        console.error('Profile error:', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, [userId, isOwnProfile]);

  if (isLoading) {
    return (
      <div className="profile-page profile-loading">
        <div className="loader-spinner"></div>
        <p>Loading profile...</p>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-page profile-error">
        <p>{error || 'Profile not found'}</p>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-header">
        <div 
          className="profile-avatar"
          style={{ backgroundColor: getAvatarColor(profile.username) }}
        >
          {profile.avatar ? (
            <img src={profile.avatar} alt={profile.username} />
          ) : (
            getInitials(profile.username)
          )}
        </div>
        <h1 className="profile-username">{profile.username}</h1>
        <p className="profile-joined">Joined {formatDate(profile.createdAt)}</p>
      </div>

      <div className="profile-stats">
        <h2>Statistics</h2>
        <div className="stats-grid">
          <div className="stat-card">
            <span className="stat-value">{profile.eloRating || 1000}</span>
            <span className="stat-label">ELO Rating</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.gamesPlayed}</span>
            <span className="stat-label">Games Played</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.gamesWon}</span>
            <span className="stat-label">Wins</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.winRate}%</span>
            <span className="stat-label">Win Rate</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.currentStreak}</span>
            <span className="stat-label">Current Streak</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.maxStreak}</span>
            <span className="stat-label">Best Streak</span>
          </div>
          <div className="stat-card">
            <span className="stat-value">{profile.stats.averageAttempts.toFixed(1)}</span>
            <span className="stat-label">Avg. Attempts</span>
          </div>
        </div>
      </div>

      {profile.achievements && profile.achievements.length > 0 && (
        <div className="profile-achievements">
          <h2>Achievements</h2>
          <div className="achievements-grid">
            {profile.achievements.map((achievement) => (
              <div 
                key={achievement.id} 
                className={`achievement-card ${achievement.unlockedAt ? 'unlocked' : 'locked'}`}
              >
                <span className="achievement-icon">{achievement.icon}</span>
                <span className="achievement-name">{achievement.name}</span>
                <span className="achievement-description">{achievement.description}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {profile.recentGames && profile.recentGames.length > 0 && (
        <div className="profile-recent-games">
          <h2>Recent Games</h2>
          <div className="games-list">
            {profile.recentGames.map((game) => (
              <div key={game.gameId} className={`game-item ${game.won ? 'won' : 'lost'}`}>
                <span className="game-mode">{game.mode}</span>
                <span className="game-result">{game.won ? 'Won' : 'Lost'}</span>
                <span className="game-attempts">{game.attempts}/6</span>
                <span className="game-date">{formatDate(game.playedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Profile;