'use client';
import { createContext, useContext, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const TherapistAuthContext = createContext(null);

export function TherapistAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [therapist, setTherapist] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  async function refreshAccessToken() {
    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => ({}));
      const nextToken = data.accessToken || data.token;
      if (!nextToken) return null;
      const role = (data.user?.role || '').toUpperCase();
      if (data.user && !['THERAPIST', 'ADMIN', 'OWNER'].includes(role)) return null;
      localStorage.setItem('pq_therapist_token', nextToken);
      if (data.user) {
        localStorage.setItem('pq_therapist_user', JSON.stringify(data.user));
        setUser(data.user);
      }
      setToken(nextToken);
      return nextToken;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      const savedToken = localStorage.getItem('pq_therapist_token');
      const savedUser = localStorage.getItem('pq_therapist_user');
      if (savedToken && savedUser) {
        try {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
          await fetchTherapistProfile(savedToken);
          return;
        } catch {
          // fall through to refresh
        }
      }
      // Try restoring via 7-day httpOnly refresh cookie even if localStorage was cleared
      const freshToken = await refreshAccessToken();
      if (!active) return;
      if (freshToken) {
        await fetchTherapistProfile(freshToken);
      } else {
        setLoading(false);
      }
    }
    restoreSession();
    const id = setInterval(() => {
      if (!document.hidden && localStorage.getItem('pq_therapist_token')) {
        refreshAccessToken();
      }
    }, 12 * 60 * 1000);
    return () => { active = false; clearInterval(id); };
  }, []);

  async function fetchTherapistProfile(tkn, retried = false) {
    try {
      const res = await fetch('/api/therapist/me', {
        credentials: 'include',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${tkn}` },
      });
      if (res.ok) {
        const data = await res.json();
        setTherapist(data);
      } else if (res.status === 401 && !retried) {
        const freshToken = await refreshAccessToken();
        if (freshToken) {
          return fetchTherapistProfile(freshToken, true);
        }
        logout();
        return;
      } else if (res.status === 401 || res.status === 403) {
        logout();
        return;
      }
    } catch (e) {
      console.error('Failed to load therapist profile', e);
    } finally {
      setLoading(false);
    }
  }

  async function login(email, password) {
    const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
    const csrfData = csrfRes.ok ? await csrfRes.json() : {};
    const csrfToken = csrfData.csrfToken || csrfData.token || '';

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Login failed');
    }

    const role = (data.user?.role || '').toUpperCase();
    if (!['THERAPIST', 'ADMIN', 'OWNER'].includes(role)) {
      throw new Error('Access denied. This portal is strictly for licensed Paniquill therapists.');
    }

    const authToken = data.accessToken || data.token;
    localStorage.setItem('pq_therapist_token', authToken);
    localStorage.setItem('pq_therapist_user', JSON.stringify(data.user));
    setToken(authToken);
    setUser(data.user);

    await fetchTherapistProfile(authToken);
    router.push('/');
    return data.user;
  }

  async function changePassword(currentPassword, newPassword) {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Could not update password.');
    const nextToken = data.accessToken || token;
    const nextUser = data.user || { ...user, mustChangePassword: false };
    localStorage.setItem('pq_therapist_token', nextToken);
    localStorage.setItem('pq_therapist_user', JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
    return nextUser;
  }

  function logout() {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    localStorage.removeItem('pq_therapist_token');
    localStorage.removeItem('pq_therapist_user');
    setToken(null);
    setUser(null);
    setTherapist(null);
    setLoading(false);
    router.push('/login');
  }

  return (
    <TherapistAuthContext.Provider
      value={{
        user,
        therapist,
        token,
        loggedIn: Boolean(user && token),
        loading,
        login,
        logout,
        changePassword,
        refreshProfile: () => token && fetchTherapistProfile(token),
      }}
    >
      {children}
    </TherapistAuthContext.Provider>
  );
}

export function useTherapistAuth() {
  const ctx = useContext(TherapistAuthContext);
  if (!ctx) throw new Error('useTherapistAuth must be used within TherapistAuthProvider');
  return ctx;
}

