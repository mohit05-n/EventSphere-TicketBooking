import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { setApiToken, setUnauthorizedHandler } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { AuthResponse, UserDto } from '../types/api';
import { AuthContext, AuthContextValue } from './authContextObject';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const setSession = useCallback((auth: AuthResponse) => {
    // Store short-lived JWT strictly in memory to prevent XSS token exfiltration from web storage.
    setApiToken(auth.token);
    setToken(auth.token);
    setUser(auth.user);
  }, []);

  const logout = useCallback(() => {
    setApiToken(null);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(
    async (email: string, password: string) => {
      const result = await authApi.login({ email, password });
      setSession(result);
      return result.user;
    },
    [setSession],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await authApi.register({ name, email, password });
      setSession(result);
      return result.user;
    },
    [setSession],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user && token),
      isAdmin: user?.role === 'ADMIN',
      login,
      register,
      logout,
      setSession,
    }),
    [user, token, login, register, logout, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
