import { Outlet } from 'react-router-dom';
import Header from './Header';
import { AchievementNotifier } from '@/components/achievements';
import './Layout.less';

const MainLayout = () => {
  return (
    <div className="main-layout">
      <Header />
      <main className="main-content">
        <Outlet />
      </main>
      {/* Global achievement unlock notifications */}
      <AchievementNotifier />
    </div>
  );
};

export default MainLayout;