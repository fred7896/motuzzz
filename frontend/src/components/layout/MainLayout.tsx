import { Outlet } from 'react-router-dom';
import Header from './Header';
import { AchievementNotifier } from '@/components/achievements';
import { useUIStore, selectModal } from '@/store/uiStore';
import Modal from '@/components/common/Modal';
import ToastContainer from '@/components/common/ToastContainer';
import CreateGameModal from '@/components/game/CreateGameModal';
import JoinGameModal from '@/components/game/JoinGameModal';
import './Layout.less';

const MainLayout = () => {
  const modal = useUIStore(selectModal);
  const { closeModal } = useUIStore();

  return (
    <div className="main-layout">
      <Header />
      <main className="main-content">
        <Outlet />
      </main>
      {/* Global achievement unlock notifications */}
      <AchievementNotifier />

      {/* Toast notifications */}
      <ToastContainer />

      {/* Global Modal */}
      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        title={
          modal.type === 'gameOver' ? 'Partie terminée' :
          modal.type === 'createGame' ? 'Créer une partie' :
          modal.type === 'joinGame' ? 'Rejoindre une partie' :
          undefined
        }
      >
        {modal.type === 'gameOver' && modal.data && (
          <div className="game-over-modal">
            <h3>{modal.data.won ? 'Félicitations !' : 'Dommage !'}</h3>
            <p>{modal.data.won ? 'Vous avez trouvé le mot !' : 'Vous n\'avez pas trouvé le mot cette fois.'}</p>
            {modal.data.mode === 'practice' && (
              <button onClick={() => window.location.reload()} className="play-again-button">
                Jouer un autre mot
              </button>
            )}
          </div>
        )}
        {modal.type === 'createGame' && <CreateGameModal />}
        {modal.type === 'joinGame' && <JoinGameModal />}
      </Modal>
    </div>
  );
};
export default MainLayout;