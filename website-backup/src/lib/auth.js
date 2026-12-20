'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { syncGuestToAccount } from './toolsStorage';

const AuthContext = createContext(null);
const USER_KEY = 'paniquill_user';
const TOKEN_KEY = 'paniquill_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem(USER_KEY);
      const savedToken = localStorage.getItem(TOKEN_KEY);
      if (savedUser) setUser(JSON.parse(savedUser));
      if (savedToken) setToken(savedToken);
    } catch (_) {}
    setLoading(false);
  }, []);

  const login = (userData, accessToken) => {
    setUser(userData);
    setToken(accessToken);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
      localStorage.setItem(TOKEN_KEY, accessToken);
    } catch (_) {}
    if (accessToken) {
      syncGuestToAccount(accessToken).catch(() => {});
    }
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
      fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    } catch (_) {}
  };

  const loggedIn = Boolean(user && token);
  const isAdmin = Boolean(user && (user.role === 'admin' || user.role === 'ADMIN' || user.role === 'owner' || user.role === 'OWNER'));
  const isTherapist = Boolean(user && (user.role === 'therapist' || user.role === 'THERAPIST'));

  return (
    <AuthContext.Provider value={{ user, token, loggedIn, isAdmin, isTherapist, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return { user: null, token: null, loggedIn: false, isAdmin: false, isTherapist: false, login: () => {}, logout: () => {}, loading: false };
  }
  return ctx;
}

