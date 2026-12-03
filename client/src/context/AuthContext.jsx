import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { tokenStore, setUnauthorizedHandler } from '../services/api';
import { authService } from '../services/accountService';

/**
 * Signed-in user state. The JWT lives in localStorage (see services/api.js);
 * on load we confirm it with GET /api/auth/me so a stale or tampered token is discarded.
 * Roles are enforced by the server - the client only uses `user.role` for display.
 */
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'checking' : 'ready'));

  const logout = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!tokenStore.get()) return;
    authService
      .me()
      .then(setUser)
      .catch(() => tokenStore.set(null))
      .finally(() => setStatus('ready'));
  }, [logout]);

  const finishAuth = useCallback(({ token, user: u }) => {
    tokenStore.set(token);
    setUser(u);
    setStatus('ready');
    return u;
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isReady: status === 'ready',
      login: (email, password) => authService.login(email, password).then(finishAuth),
      register: (payload) => authService.register(payload).then(finishAuth),
      logout,
      // Profile/address endpoints return the updated user; this keeps the header etc. in sync.
      updateUser: setUser,
    }),
    [user, status, finishAuth, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
