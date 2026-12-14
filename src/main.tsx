import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuthScreen, PendingApprovalScreen, SetNewPasswordScreen, LoadingScreen } from './components/auth/AuthScreen';
import { PublicTrackView } from './components/portal/PublicTrackView';

const STAFF_ROLES = ['admin', 'manager', 'technician', 'receptionist'];

const Gate = () => {
  const { session, profile, loading, isRecovery } = useAuth();
  if (loading) return <LoadingScreen />;
  if (isRecovery) return <SetNewPasswordScreen />;
  if (!session) return <AuthScreen />;
  if (!profile) return <LoadingScreen label="Setting up your account…" />;
  if (!STAFF_ROLES.includes(profile.role)) return <PendingApprovalScreen />;
  return <App />;
};

// Public customer tracking page: /track (no login)
const isTrackPage = window.location.pathname.replace(/\/+$/, '') === '/track';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isTrackPage ? (
      <PublicTrackView />
    ) : (
      <AuthProvider>
        <Gate />
      </AuthProvider>
    )}
  </StrictMode>,
);
