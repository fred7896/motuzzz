import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import './CreateGameModal.less';

const CreateGameModal = () => {
  const navigate = useNavigate();
  const { closeModal, addToast } = useUIStore();
  const [wordLength, setWordLength] = useState(5);
  const [maxAttempts, setMaxAttempts] = useState(6);
  const [isPrivate, setIsPrivate] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleCreateGame = async () => {
    try {
      setIsLoading(true);
      const response = await api.post('/games', {
        mode: 'quick',
        wordLength,
        maxAttempts,
        isPrivate,
      });

      const gameId = response.data.data.id;
      addToast('Partie créée avec succès !', 'success');
      closeModal();
      navigate(`/game/${gameId}`);
    } catch (error: any) {
      console.error('Error creating game:', error);
      addToast(error.response?.data?.message || 'Erreur lors de la création de la partie', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="create-game-modal">
      <h2>Créer une partie multijoueur</h2>

      <div className="form-group">
        <label htmlFor="wordLength">Longueur du mot</label>
        <select
          id="wordLength"
          value={wordLength}
          onChange={(e) => setWordLength(Number(e.target.value))}
          disabled={isLoading}
        >
          {[4, 5, 6, 7, 8, 9, 10].map((length) => (
            <option key={length} value={length}>
              {length} lettres
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="maxAttempts">Nombre de tentatives</label>
        <select
          id="maxAttempts"
          value={maxAttempts}
          onChange={(e) => setMaxAttempts(Number(e.target.value))}
          disabled={isLoading}
        >
          {[4, 5, 6, 7, 8].map((attempts) => (
            <option key={attempts} value={attempts}>
              {attempts} tentatives
            </option>
          ))}
        </select>
      </div>

      <div className="form-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={isPrivate}
            onChange={(e) => setIsPrivate(e.target.checked)}
            disabled={isLoading}
          />
          <span>Partie privée</span>
        </label>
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
          onClick={handleCreateGame}
          disabled={isLoading}
        >
          {isLoading ? 'Création...' : 'Créer la partie'}
        </button>
      </div>
    </div>
  );
};

export default CreateGameModal;
