import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiFetch, getMemorySessionToken, setMemorySessionToken } from '../lib/api.ts';
import { auth, logOutFirebase, signInWithGoogle } from '../lib/firebase.ts';
import type { Profile, SiteSettings } from '../types/askala.ts';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  unreadNotifications: number;
  settings: SiteSettings;
  darkMode: boolean;
  toggleDarkMode: () => void;
  loginWithEmail: (email: string, password: string) => Promise<Profile>;
  registerWithEmail: (input: {
    displayName: string;
    penName?: string;
    email: string;
    password: string;
  }) => Promise<Profile>;
  loginWithGoogle: () => Promise<Profile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setDirectSession: (token: string | null, profile: Profile | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SiteSettings>({
    site_name: 'ASKALA',
    tagline: 'Setiap Kata Punya Ruang.',
    alt_tagline: 'Merawat Kata, Menghidupkan Gagasan.',
  });

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('askala_dark_mode') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('askala_dark_mode', darkMode ? '1' : '0');
    } catch {
      // ignore storage failure
    }
  }, [darkMode]);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiFetch<{ profile: Profile; unreadNotifications: number }>(
        '/api/auth/me',
        { requireAuth: true },
      );
      setProfile(data.profile);
      setUnreadNotifications(data.unreadNotifications ?? 0);
    } catch {
      setProfile(null);
      setUnreadNotifications(0);
    }
  }, []);

  useEffect(() => {
    apiFetch<{ settings: SiteSettings }>('/api/settings')
      .then((res) => setSettings(res.settings))
      .catch(() => {});

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (getMemorySessionToken()) {
        await refreshProfile();
        setLoading(false);
        return;
      }
      if (firebaseUser) {
        try {
          const token = await firebaseUser.getIdToken();
          const res = await fetch('/api/auth/google-sync', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            await refreshProfile();
          }
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
        setUnreadNotifications(0);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [refreshProfile]);

  const setDirectSession = useCallback((token: string | null, nextProfile: Profile | null) => {
    setMemorySessionToken(token);
    setProfile(nextProfile);
    if (!nextProfile) {
      setUnreadNotifications(0);
    }
  }, []);

  const loginWithEmail = useCallback(
    async (email: string, password: string): Promise<Profile> => {
      const res = await apiFetch<{ token: string; profile: Profile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setMemorySessionToken(res.token);
      setProfile(res.profile);
      await refreshProfile();
      return res.profile;
    },
    [refreshProfile],
  );

  const registerWithEmail = useCallback(
    async (input: {
      displayName: string;
      penName?: string;
      email: string;
      password: string;
    }): Promise<Profile> => {
      const res = await apiFetch<{ token: string; profile: Profile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      setMemorySessionToken(res.token);
      setProfile(res.profile);
      setUnreadNotifications(0);
      return res.profile;
    },
    [],
  );

  const loginWithGoogle = useCallback(async (): Promise<Profile> => {
    setMemorySessionToken(null);
    const cred = await signInWithGoogle();
    const token = await cred.user.getIdToken();
    const res = await fetch('/api/auth/google-sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData?.error || 'Gagal menyinkronkan akun Google.');
    }
    const data = (await res.json()) as { profile: Profile };
    setProfile(data.profile);
    await refreshProfile();
    return data.profile;
  }, [refreshProfile]);

  const logout = useCallback(async () => {
    setMemorySessionToken(null);
    setProfile(null);
    setUnreadNotifications(0);
    await logOutFirebase().catch(() => {});
  }, []);

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        unreadNotifications,
        settings,
        darkMode,
        toggleDarkMode,
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        refreshProfile,
        setDirectSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
