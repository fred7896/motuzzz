import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUIStore } from '@/store/uiStore';
import './JoinGameModal.less';

const JoinGameModal = () => {
  const navigate = useNavigate();
  const { closeModal, addToast } = useUIStore();
  const [gameCode, setGameCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleJoinGame = async () => {
    if (!gameCode.trim()) {
      addToast('Veuillez entrer un code de partie', 'warning');
      return;
    }

    try {
      setIsLoading(true);
      closeModal();
      navigate(`/game/${gameCode.trim()}`);
    } catch (error: any) {
      console.error('Error joining game:', error);
      addToast('Erreur lors de la connexion à la partie', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleJoinGame();
    }
  };

  return (
    <div className="join-game-modal">
      <h2>Rejoindre une partie</h2>

      <div className="form-group">
        <label htmlFor="gameCode">Code de la partie</label>
        <input
          id="gameCode"
          type="text"
          value={gameCode}
          onChange={(e) => setGameCode(e.target.value.toUpperCase())}
          onKeyPress={handleKeyPress}
          placeholder="Entrez le code de la partie"
          disabled={isLoading}
          autoFocus
          maxLength={50}
        />
        <p className="help-text">
          Demandez le code de la partie à l'hôte
        </p>
      </div>

      <div className="modal-actions">
        <button
          className="btn btn-secondary"
          onClick={closeModal}
          disabled={isLoading}
        >
          Annuler
        </button>
        <button
          className="btn btn-primary"
          onClick={handleJoinGame}
          disabled={isLoading || !gameCode.trim()}
        >
          {isLoading ? 'Connexion...' : 'Rejoindre'}
        </button>
      </div>
    </div>
  );
};

export default JoinGameModal;
