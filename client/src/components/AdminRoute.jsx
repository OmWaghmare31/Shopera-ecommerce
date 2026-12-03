import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

let lastDeniedAt = 0; // avoids a duplicate toast when React re-runs effects in development

function AccessDenied() {
  const toast = useToast();
  useEffect(() => {
    if (Date.now() - lastDeniedAt < 1500) return;
    lastDeniedAt = Date.now();
    toast.show('Access denied: the admin dashboard is only available to administrators.', { type: 'error', duration: 5000 });
  }, [toast]);
  return <Navigate to="/" replace />;
}

/**
 * Guards /admin pages: guests go to /login (and come back afterwards),
 * signed-in customers go to the homepage with an "access denied" message.
 * The API enforces the same rule (401/403), so this is only a UX convenience.
 */
export default function AdminRoute({ children }) {
  const { user, isAuthenticated, isReady } = useAuth();
  const location = useLocation();

  if (!isReady) return <div className="container page"><div className="spinner" aria-label="Loading" /></div>;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user?.role !== 'admin') return <AccessDenied />;
  return children;
}
