import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type { DashboardPayload, SafeUser } from '../../shared/types.ts';
import { apiFetch, setAuthToken } from '../lib/api.ts';

interface AuthContextValue {
  user: SafeUser | null;
  dashboard: DashboardPayload | null;
  loading: boolean;
  refreshDashboard: () => Promise<DashboardPayload | null>;
  login: (email: string, password: string) => Promise<SafeUser>;
  loginDemoClient: () => Promise<SafeUser>;
  register: (payload: Record<string, unknown>) => Promise<{ user: SafeUser; demoOtpPreview?: string }>;
  bootstrapAdmin: (payload: Record<string, unknown>) => Promise<SafeUser>;
  logout: () => Promise<void>;
  setUserDirect: (user: SafeUser) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshDashboard = useCallback(async (): Promise<DashboardPayload | null> => {
    try {
      const data = await apiFetch<DashboardPayload>('/api/dashboard');
      setUser(data.user);
      setDashboard(data);
      return data;
    } catch {
      setUser(null);
      setDashboard(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch<{ user: SafeUser }>('/api/auth/me');
        if (!active) return;
        setUser(res.user);
        const dash = await apiFetch<DashboardPayload>('/api/dashboard');
        if (!active) return;
        setDashboard(dash);
      } catch {
        if (!active) return;
        setUser(null);
        setDashboard(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (email: string, password: string): Promise<SafeUser> => {
      const res = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshDashboard();
      return res.user;
    },
    [refreshDashboard]
  );

  const loginDemoClient = useCallback(async (): Promise<SafeUser> => {
    const res = await apiFetch<{ token: string; user: SafeUser }>('/api/auth/demo-client', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    setAuthToken(res.token);
    setUser(res.user);
    await refreshDashboard();
    return res.user;
  }, [refreshDashboard]);

  const register = useCallback(
    async (
      payload: Record<string, unknown>
    ): Promise<{ user: SafeUser; demoOtpPreview?: string }> => {
      const res = await apiFetch<{
        token: string;
        user: SafeUser;
        demoOtpPreview?: string;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshDashboard();
      return { user: res.user, demoOtpPreview: res.demoOtpPreview };
    },
    [refreshDashboard]
  );

  const bootstrapAdmin = useCallback(
    async (payload: Record<string, unknown>): Promise<SafeUser> => {
      const res = await apiFetch<{ token: string; user: SafeUser }>('/api/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      await refreshDashboard();
      return res.user;
    },
    [refreshDashboard]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network error on logout
    }
    setAuthToken(null);
    setUser(null);
    setDashboard(null);
  }, []);

  const setUserDirect = useCallback((next: SafeUser) => {
    setUser(next);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        dashboard,
        loading,
        refreshDashboard,
        login,
        loginDemoClient,
        register,
        bootstrapAdmin,
        logout,
        setUserDirect,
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
