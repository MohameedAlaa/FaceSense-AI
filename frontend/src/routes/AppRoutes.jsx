import { Suspense, lazy } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';
import Button from '../components/common/Button';
import Waiting from '../components/common/Waiting';
import { useAuth } from '../hooks/useAuth';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import AnalyzePage from '../pages/AnalyzePage';

const VideoPage = lazy(() => import('../pages/VideoPage'));
const HistoryPage = lazy(() => import('../pages/HistoryPage'));
const InsightsPage = lazy(() => import('../pages/InsightsPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));
const AdminPage = lazy(() => import('../pages/AdminPage'));

function RouteLoadingFallback() {
  return (
    <p role="status" aria-label="Loading page content" className="py-16 text-center">
      <Waiting>Loading…</Waiting>
    </p>
  );
}

function Shell() {
  return (
    <AppShell>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

function ProtectedRoute({ admin = false }) {
  const { isAuthenticated, isAdmin, isLoading, sessionError, refreshUser } = useAuth();
  const location = useLocation();

  if (isLoading) return <RouteLoadingFallback />;
  if (sessionError) {
    return (
      <div role="alert" className="grid justify-items-center gap-4 py-16 text-center">
        <p className="font-semibold">{sessionError}</p>
        <Button onClick={refreshUser}>Try again</Button>
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location }} replace />;
  if (admin && !isAdmin) {
    return (
      <div className="grid justify-items-start gap-4">
        <h1>Administrators only</h1>
        <p>Your account cannot review labels.</p>
        <Link className="link" to="/analyze">Back to Analyze</Link>
      </div>
    );
  }
  return <Outlet />;
}

function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();
  const { state } = useLocation();
  return isAuthenticated ? <Navigate to={state?.from?.pathname || '/analyze'} replace /> : <Outlet />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route element={<Shell />}>
        <Route path="/analyze" element={<AnalyzePage />} />
        <Route path="/video" element={<VideoPage />} />
        <Route path="/insights" element={<InsightsPage />} />
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route element={<ProtectedRoute admin />}>
          <Route path="/admin" element={<AdminPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/analyze" replace />} />
    </Routes>
  );
}
