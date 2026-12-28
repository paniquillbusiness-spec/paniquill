'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

const AuthContext = createContext(null);
const USER_KEY = 'paniquill_admin_user';
const TOKEN_KEY = 'paniquill_admin_token';

export function AdminAuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function verifySavedSession() {
      try {
        const savedUser = localStorage.getItem(USER_KEY);
        const savedToken = localStorage.getItem(TOKEN_KEY);
        if (savedUser && savedToken) {
          const res = await fetch('/api/admin/auth/me', {
            credentials: 'include',
            cache: 'no-store',
            headers: { Authorization: `Bearer ${savedToken}` },
          });
          if (!active) return;
          if (res.ok) {
            const data = await res.json();
            const u = data.user || JSON.parse(savedUser);
            const role = u.role?.toLowerCase();
            if (role === 'admin' || role === 'owner' || role === 'staff') {
              setUser(u);
              setToken(savedToken);
              setLoading(false);
              return;
            }
          }
          if (res.status === 401 || res.status === 403) {
            // Token expired or revoked — clear stale session immediately
            localStorage.removeItem(USER_KEY);
            localStorage.removeItem(TOKEN_KEY);
          } else {
            // Keep saved session on transient 5xx/network hiccups so deploys don't log admins out
            setUser(JSON.parse(savedUser));
            setToken(savedToken);
          }
        }
      } catch (_) {
        try {
          const savedUser = localStorage.getItem(USER_KEY);
          const savedToken = localStorage.getItem(TOKEN_KEY);
          if (active && savedUser && savedToken) {
            setUser(JSON.parse(savedUser));
            setToken(savedToken);
          }
        } catch (__) {}
      }
      if (active) setLoading(false);
    }
    verifySavedSession();
    return () => { active = false; };
  }, []);

  const login = (userData, accessToken) => {
    const role = userData.role?.toLowerCase();
    if (role !== 'admin' && role !== 'owner' && role !== 'staff') {
      throw new Error('Access denied. Administrator privileges required.');
    }
    setUser(userData);
    setToken(accessToken);
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(userData));
      localStorage.setItem(TOKEN_KEY, accessToken);
    } catch (_) {}
  };

  const logout = () => {
    const activeToken = token || (typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null);
    fetch('/api/admin/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: activeToken ? { Authorization: `Bearer ${activeToken}` } : {},
    }).catch(() => {});
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    router.push('/login');
  };

  const loggedIn = Boolean(user && token);
  const roleUpper = user?.role?.toUpperCase() || '';
  const isOwner = roleUpper === 'OWNER' || roleUpper === 'ADMIN';
  const permissions = Array.isArray(user?.permissions) ? user.permissions : (isOwner ? ['*'] : []);

  const hasPermission = (required) => {
    if (!required || required.length === 0) return true;
    if (isOwner || permissions.includes('*')) return true;
    const list = Array.isArray(required) ? required : [required];
    return list.some((p) => permissions.includes(p));
  };

  return (
    <AuthContext.Provider value={{ user, token, loggedIn, isOwner, permissions, hasPermission, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    return { user: null, token: null, loggedIn: false, isOwner: false, permissions: [], hasPermission: () => false, login: () => {}, logout: () => {}, loading: false };
  }
  return ctx;
}

