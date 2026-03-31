'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { initApiClientAuth } from '@/lib/api-client';

/**
 * Wires the Zustand auth store into the Axios client so request interceptors
 * can read/write the in-memory access token without circular imports.
 * Must be rendered inside the root layout (client component).
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { accessToken, setAccessToken } = useAuthStore();

  useEffect(() => {
    initApiClientAuth(
      () => useAuthStore.getState().accessToken,
      (token) => useAuthStore.getState().setAccessToken(token),
    );
  }, []);

  // Keep api-client in sync on every token change
  useEffect(() => {
    initApiClientAuth(
      () => useAuthStore.getState().accessToken,
      (token) => useAuthStore.getState().setAccessToken(token),
    );
  }, [accessToken, setAccessToken]);

  return <>{children}</>;
}
