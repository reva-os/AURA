'use client';

import type { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from '@aura/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { API_BASE, parseApiResponse } from '../../lib/api';

interface AuthContextValue {
  loading: boolean;
  login(input: LoginRequest): Promise<AuthUser>;
  logout(): Promise<void>;
  register(input: RegisterRequest): Promise<AuthUser>;
  request<T>(path: string, init?: RequestInit): Promise<T>;
  stream(path: string, init?: RequestInit): Promise<Response>;
  user: AuthUser | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        credentials: 'include',
        method: 'POST',
      });
      if (!response.ok) {
        setAccessToken(null);
        setUser(null);
        return null;
      }
      const auth = await parseApiResponse<AuthResponse>(response);
      setAccessToken(auth.accessToken);
      setUser(auth.user);
      return auth.accessToken;
    } catch {
      setAccessToken(null);
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void refresh().finally(() => setLoading(false));
  }, [refresh]);

  const authenticate = useCallback(async (path: string, input: LoginRequest | RegisterRequest) => {
    const response = await fetch(`${API_BASE}${path}`, {
      body: JSON.stringify(input),
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    });
    const auth = await parseApiResponse<AuthResponse>(response);
    setAccessToken(auth.accessToken);
    setUser(auth.user);
    return auth.user;
  }, []);

  const request = useCallback(
    async <T,>(path: string, init: RequestInit = {}) => {
      let token = accessToken;
      if (!token) token = await refresh();
      const perform = (currentToken: string | null) =>
        fetch(`${API_BASE}${path}`, {
          ...init,
          credentials: 'include',
          headers: {
            ...(init.body ? { 'content-type': 'application/json' } : {}),
            ...(currentToken ? { authorization: `Bearer ${currentToken}` } : {}),
            ...init.headers,
          },
        });
      let response = await perform(token);
      if (response.status === 401) {
        token = await refresh();
        if (token) response = await perform(token);
      }
      return parseApiResponse<T>(response);
    },
    [accessToken, refresh],
  );

  const stream = useCallback(
    async (path: string, init: RequestInit = {}) => {
      let token = accessToken;
      if (!token) token = await refresh();
      const response = await fetch(`${API_BASE}${path}`, {
        ...init,
        credentials: 'include',
        headers: {
          ...(init.body ? { 'content-type': 'application/json' } : {}),
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
      if (!response.ok) await parseApiResponse(response);
      return response;
    },
    [accessToken, refresh],
  );

  const logout = useCallback(async () => {
    await fetch(`${API_BASE}/auth/logout`, { credentials: 'include', method: 'POST' });
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      loading,
      login: (input) => authenticate('/auth/login', input),
      logout,
      register: (input) => authenticate('/auth/register', input),
      request,
      stream,
      user,
    }),
    [authenticate, loading, logout, request, stream, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
