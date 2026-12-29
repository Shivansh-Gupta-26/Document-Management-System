import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { Spinner } from './components/common/UI';

import { LandingPage } from './pages/LandingPage';
import { RegisterPage } from './pages/RegisterPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { AllDocumentsPage } from './pages/AllDocumentsPage';
import { FoldersPage } from './pages/FoldersPage';
import { RecentDocumentsPage } from './pages/RecentDocumentsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { SharedDocumentsPage } from './pages/SharedDocumentsPage';
import { TrashPage } from './pages/TrashPage';
import { AiAssistantPage } from './pages/AiAssistantPage';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { PublicSharePage } from './pages/PublicSharePage';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner className="w-7 h-7 text-brand-600" />
      </div>
    );
  }
  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const GuestRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Spinner className="w-7 h-7 text-brand-600" />
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
};

export default function App() {
  return (
    <Routes>
      {/* Public pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/share/:token" element={<PublicSharePage />} />
      <Route
        path="/login"
        element={
          <GuestRoute>
            <LoginPage />
          </GuestRoute>
        }
      />
      <Route
        path="/register"
        element={
          <GuestRoute>
            <RegisterPage />
          </GuestRoute>
        }
      />

      {/* Protected Workspace */}
      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/documents" element={<AllDocumentsPage />} />
        <Route path="/folders" element={<FoldersPage />} />
        <Route path="/recent" element={<RecentDocumentsPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="/shared" element={<SharedDocumentsPage />} />
        <Route path="/trash" element={<TrashPage />} />
        <Route path="/ai-assistant" element={<AiAssistantPage />} />
        <Route path="/activity" element={<ActivityHistoryPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
