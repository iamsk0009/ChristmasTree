import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ui/ErrorBoundary';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const SelectTreePage = lazy(() => import('./pages/SelectTreePage'));
const CreatorPage = lazy(() => import('./pages/CreatorPage'));
const MySharedTreesPage = lazy(() => import('./pages/MySharedTreesPage'));
const JoinSharedTreePage = lazy(() => import('./pages/JoinSharedTreePage'));
const SharedTreePage = lazy(() => import('./pages/SharedTreePage'));
const ExplorePage = lazy(() => import('./pages/ExplorePage'));
const ARStudioPage = lazy(() =>
  import('./features/ar-studio/components/ARStudioPage')
);

function RouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#061812] text-[#F7F3E9]">
      <div className="flex flex-col items-center gap-3">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D6AD43]/25 border-t-[#D6AD43]" />
        <span className="text-xs tracking-wide text-[#F5D78E]/80">
          Loading Christmas Studio...
        </span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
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
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
