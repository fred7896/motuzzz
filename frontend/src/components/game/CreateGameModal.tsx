import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/services/api';
import { useUIStore } from '@/store/uiStore';
import './CreateGameModal.less';

const CreateGameModal = () => {
  const navigate = useNavigate();
  const { closeModal, addToast } = useUIStore();
  const [wordCount, setWordCount] = useState(3);
  const [randomLength, setRandomLength] = useState(true);
  const [fixedWordLength, setFixedWordLength] = useState(5);
  const [maxAttempts, setMaxAttempts] = useState(6);
  const [isPrivate, setIsPrivate] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleCreateGame = async () => {
    try {
      setIsLoading(true);
      const response = await api.post('/games', {
        mode: 'quick',
        wordCount,
        randomLength,
        wordLength: randomLength ? undefined : fixedWordLength,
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
        <label htmlFor="wordCount">Nombre de mots à deviner</label>
        <select
          id="wordCount"
          value={wordCount}
          onChange={(e) => setWordCount(Number(e.target.value))}
          disabled={isLoading}
        >
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => (
            <option key={count} value={count}>
              {count} {count === 1 ? 'mot' : 'mots'}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group checkbox-group">
        <label>
          <input
            type="checkbox"
            checked={randomLength}
            onChange={(e) => setRandomLength(e.target.checked)}
            disabled={isLoading}
          />
          <span>Longueur aléatoire (4-10 lettres)</span>
        </label>
      </div>

      {!randomLength && (
        <div className="form-group">
          <label htmlFor="fixedWordLength">Longueur des mots</label>
          <select
            id="fixedWordLength"
            value={fixedWordLength}
            onChange={(e) => setFixedWordLength(Number(e.target.value))}
            disabled={isLoading}
          >
            {[4, 5, 6, 7, 8, 9, 10].map((length) => (
              <option key={length} value={length}>
                {length} lettres
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="form-group">
        <label htmlFor="maxAttempts">Nombre de tentatives par mot</label>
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
