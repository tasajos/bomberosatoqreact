import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { ReactNode } from 'react';
import { authApi, type AuthUser } from '../services/api';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  /** Cambia el rol activo (usuarios con dos roles). Devuelve el usuario actualizado. */
  cambiarRol: (role: string) => Promise<AuthUser>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('ya_token');
    if (!token) { setLoading(false); return; }

    authApi.me()
      .then(setUser)
      .catch(() => localStorage.removeItem('ya_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string): Promise<AuthUser> {
    const { token, user: u } = await authApi.login(email, password);
    localStorage.setItem('ya_token', token);
    setUser(u);
    return u;
  }

  const cambiarRol = useCallback(async (role: string): Promise<AuthUser> => {
    const { token, user: u } = await authApi.cambiarRol(role);
    localStorage.setItem('ya_token', token);
    setUser(u);
    return u;
  }, []);

  function logout() {
    localStorage.removeItem('ya_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, cambiarRol, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
