import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import SelectTreePage from './pages/SelectTreePage';
import CreatorPage from './pages/CreatorPage';
import MySharedTreesPage from './pages/MySharedTreesPage';
import JoinSharedTreePage from './pages/JoinSharedTreePage';
import SharedTreePage from './pages/SharedTreePage';
import ExplorePage from './pages/ExplorePage';
import ARStudioPage from './features/ar-studio/components/ARStudioPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/select-tree" element={<SelectTreePage />} />
        <Route path="/create" element={<CreatorPage />} />
        <Route path="/my-trees" element={<MySharedTreesPage />} />
        <Route path="/join/:shareId" element={<JoinSharedTreePage />} />
        <Route path="/tree/:shareId" element={<SharedTreePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/ar" element={<ARStudioPage />} />
        <Route path="/ar/:shareId" element={<ARStudioPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
