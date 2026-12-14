'use client';
import type { AuthUser } from '@rivalwatch/shared';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
} from 'react';

import { apiClient } from '@/lib/api-client';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const store = { user: null as AuthUser | null, status: 'loading' as AuthStatus };
const listeners = new Set<() => void>();

function publish(user: AuthUser | null, status: AuthStatus) {
  store.user = user;
  store.status = status;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const userSnapshot = () => store.user;
const statusSnapshot = () => store.status;
const serverUserSnapshot = () => null;
const serverStatusSnapshot = (): AuthStatus => 'loading';

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(subscribe, userSnapshot, serverUserSnapshot);
  const status = useSyncExternalStore(subscribe, statusSnapshot, serverStatusSnapshot);

  const refresh = useCallback(async () => {
    try {
      const current = await apiClient.authMe();
      publish(current, current ? 'authenticated' : 'guest');
    } catch {
      publish(null, 'guest');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      refresh,
      signIn: async (email, password) => {
        const next = await apiClient.login({ email, password });
        publish(next, 'authenticated');
      },
      signUp: async (name, email, password) => {
        const next = await apiClient.signup({ name, email, password });
        publish(next, 'authenticated');
      },
      signOut: async () => {
        try {
          await apiClient.logout();
        } finally {
          publish(null, 'guest');
        }
      },
    }),
    [refresh, status, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
