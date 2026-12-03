import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface DeliveryAddress {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  postalCode: string;
}

export interface AuthUser {
  id: string;
  role?: 'customer' | 'admin';
  fullName: string;
  email: string;
  phone: string;
  deliveryAddress: DeliveryAddress;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  createdAt: string;
  status: string;
  subtotal: number;
  deliveryCharge: number;
  grandTotal: number;
  city: string;
  address: string;
  phone: string;
  items: Array<{
    id: string;
    name: string;
    price: number;
    qty: number;
    img: string;
  }>;
}

interface RegisterInput {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  code?: string;
}

export interface AdminStatusResponse {
  dbReady: boolean;
  configured: boolean;
  adminEmail: string;
  envManaged?: boolean;
  error?: string;
  code?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  orders: OrderRecord[];
  isAuthenticated: boolean;
  isLoading: boolean;
  isCustomerInitializing: boolean;
  register: (input: RegisterInput) => Promise<AuthActionResult>;
  login: (email: string, password: string) => Promise<AuthActionResult>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: {
    fullName: string;
    phone: string;
    deliveryAddress: DeliveryAddress;
  }) => Promise<AuthActionResult>;
  recordOrder: (payload: {
    city: string;
    address: string;
    phone: string;
    items: OrderRecord['items'];
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;

  // Separate Admin Authentication State & Actions
  adminUser: AuthUser | null;
  isAdminAuthenticated: boolean;
  isAdminInitializing: boolean;
  isAdminLoading: boolean;
  fetchAdminStatus: () => Promise<AdminStatusResponse>;
  adminLogin: (email: string, password: string) => Promise<AuthActionResult>;
  adminBootstrap: (payload: {
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<AuthActionResult>;
  adminLogout: () => Promise<void>;
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function buildAuthHeaders(token: string | null, extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

interface ParsedJsonResponse<T> {
  ok: boolean;
  status: number;
  data: T | null;
  isGatewayRestart: boolean;
}

async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit,
  maxRetries = 2
): Promise<ParsedJsonResponse<T>> {
  let attempt = 0;
  while (true) {
    try {
      const res = await fetch(url, init);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      let parsed: T | null = null;
      if (rawText && contentType.includes('application/json')) {
        try {
          parsed = JSON.parse(rawText) as T;
        } catch {
          parsed = null;
        }
      } else if (rawText) {
        try {
          parsed = JSON.parse(rawText) as T;
        } catch {
          parsed = null;
        }
      }

      // Only retry if proxy/server returned a transient 502/503/504 HTML/non-JSON warm-up page
      const isGatewayHtml =
        parsed === null && (res.status === 502 || res.status === 503 || res.status === 504);

      if (isGatewayHtml && attempt < maxRetries) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 650 * attempt));
        continue;
      }

      return {
        ok: res.ok,
        status: res.status,
        data: parsed,
        isGatewayRestart: isGatewayHtml,
      };
    } catch {
      if (attempt < maxRetries) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 650 * attempt));
        continue;
      }
      throw new Error('CONNECTION_FAILED');
    }
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Tokens stay strictly in React memory; browser HttpOnly cookies persist across page refresh
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCustomerInitializing, setIsCustomerInitializing] = useState(true);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
  const [isAdminLoading, setIsAdminLoading] = useState(false);
  const [isAdminInitializing, setIsAdminInitializing] = useState(true);

  // Restore persisted HttpOnly cookie sessions on initial mount / page refresh
  useEffect(() => {
    let active = true;

    async function restoreSessions() {
      const restoreCustomer = fetch('/api/auth/me', {
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
        .then(async (res) => {
          if (!active) return;
          if (res.ok) {
            const data = (await res.json()) as { user?: AuthUser; orders?: OrderRecord[] };
            if (data.user && data.user.role !== 'admin') {
              setUser(data.user);
              setOrders(Array.isArray(data.orders) ? data.orders : []);
            }
          }
        })
        .catch(() => {
          // Ignore silent restore errors
        })
        .finally(() => {
          if (active) setIsCustomerInitializing(false);
        });

      const restoreAdmin = fetch('/api/admin/auth/me', {
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      })
        .then(async (res) => {
          if (!active) return;
          if (res.ok) {
            const data = (await res.json()) as { admin?: AuthUser };
            if (data.admin && data.admin.role === 'admin') {
              setAdminUser(data.admin);
            }
          }
        })
        .catch(() => {
          // Ignore silent restore errors
        })
        .finally(() => {
          if (active) setIsAdminInitializing(false);
        });

      await Promise.all([restoreCustomer, restoreAdmin]);
    }

    void restoreSessions();
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      const res = await fetchJsonWithRetry<{
        token?: string;
        user?: AuthUser;
        error?: string;
        code?: string;
      }>('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(input),
      });
      if (!res.ok || !res.data?.token || !res.data?.user) {
        return {
          ok: false,
          error:
            res.data?.error ||
            (res.isGatewayRestart
              ? 'Server is starting up. Please try again in a moment.'
              : 'Could not create account.'),
          code: res.data?.code,
        };
      }
      setToken(res.data.token);
      setUser(res.data.user);
      setOrders([]);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to connect to server right now. Please try again.' };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    setIsLoading(true);
    try {
      const res = await fetchJsonWithRetry<{
        token?: string;
        user?: AuthUser;
        error?: string;
        code?: string;
      }>('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok || !res.data?.token || !res.data?.user) {
        return {
          ok: false,
          error:
            res.data?.error ||
            (res.isGatewayRestart
              ? 'Server is starting up. Please try clicking Login again in 2 seconds.'
              : `Unable to verify sign-in (HTTP ${res.status}). Please try again.`),
          code: res.data?.code,
        };
      }
      setToken(res.data.token);
      setUser(res.data.user);

      try {
        const meRes = await fetch('/api/auth/me', {
          credentials: 'include',
          headers: buildAuthHeaders(res.data.token),
        });
        if (meRes.ok) {
          const meData = (await meRes.json()) as { orders?: OrderRecord[] };
          setOrders(Array.isArray(meData.orders) ? meData.orders : []);
        }
      } catch {
        // Non-blocking orders load
      }

      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server right now. Please try again in a moment.' };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // Ignore network errors on logout
    }
    setToken(null);
    setUser(null);
    setOrders([]);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user && !token) return;
    try {
      const res = await fetch('/api/auth/me', {
        credentials: 'include',
        headers: buildAuthHeaders(token),
      });
      if (res.status === 401) {
        setToken(null);
        setUser(null);
        setOrders([]);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as { user?: AuthUser; orders?: OrderRecord[] };
      if (data.user) setUser(data.user);
      if (Array.isArray(data.orders)) setOrders(data.orders);
    } catch {
      // Ignore refresh failures
    }
  }, [token, user]);

  const updateProfile = useCallback(
    async (payload: {
      fullName: string;
      phone: string;
      deliveryAddress: DeliveryAddress;
    }): Promise<AuthActionResult> => {
      if (!user && !token) {
        return { ok: false, error: 'Please log in to save profile changes.' };
      }
      setIsLoading(true);
      try {
        const headers = buildAuthHeaders(token, { 'Content-Type': 'application/json' });
        const res = await fetch('/api/account/profile', {
          method: 'PUT',
          credentials: 'include',
          headers,
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { user?: AuthUser; error?: string; code?: string };
        if (!res.ok || !data.user) {
          if (res.status === 401) {
            setToken(null);
            setUser(null);
          }
          return { ok: false, error: data.error || 'Failed to update profile.', code: data.code };
        }
        setUser(data.user);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error. Please try again.' };
      } finally {
        setIsLoading(false);
      }
    },
    [token, user]
  );

  const recordOrder = useCallback(
    async (payload: {
      city: string;
      address: string;
      phone: string;
      items: OrderRecord['items'];
    }) => {
      if (!user && !token) return;
      try {
        const headers = buildAuthHeaders(token, { 'Content-Type': 'application/json' });
        const res = await fetch('/api/account/orders', {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const data = (await res.json()) as { order?: OrderRecord };
          if (data.order) {
            setOrders((prev) => [data.order!, ...prev]);
          }
        }
      } catch {
        // Non-blocking order logging
      }
    },
    [token, user]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        return { ok: false, message: data.error || 'Please enter a valid email address.' };
      }
      return {
        ok: true,
        message:
          data.message ||
          'If an account exists for that email, recovery instructions have been sent.',
      };
    } catch {
      return { ok: false, message: 'Network error. Please try again.' };
    }
  }, []);

  // ===================== ADMIN AUTHENTICATION =====================

  const fetchAdminStatus = useCallback(async (): Promise<AdminStatusResponse> => {
    try {
      const res = await fetchJsonWithRetry<Partial<AdminStatusResponse>>(
        '/api/admin/auth/status',
        {
          credentials: 'include',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        }
      );
      if (!res.ok || !res.data) {
        return {
          dbReady: false,
          configured: false,
          adminEmail: res.data?.adminEmail || 'raheela60@gmail.com',
          error:
            res.data?.error ||
            (res.isGatewayRestart
              ? 'Server is starting up. Please click Retry Connection.'
              : 'Database connection error.'),
          code: res.data?.code || 'DB_ERROR',
        };
      }
      return {
        dbReady: Boolean(res.data.dbReady),
        configured: Boolean(res.data.configured),
        adminEmail: res.data.adminEmail || 'raheela60@gmail.com',
        envManaged: Boolean(res.data.envManaged),
      };
    } catch {
      return {
        dbReady: false,
        configured: false,
        adminEmail: 'raheela60@gmail.com',
        error: 'Unable to reach authentication server. Please click Retry Connection.',
        code: 'NETWORK_ERROR',
      };
    }
  }, []);

  const adminLogin = useCallback(
    async (email: string, password: string): Promise<AuthActionResult> => {
      setIsAdminLoading(true);
      try {
        const res = await fetchJsonWithRetry<{
          token?: string;
          admin?: AuthUser;
          error?: string;
          code?: string;
        }>('/api/admin/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({ email, password }),
        });
        if (!res.ok || !res.data?.token || !res.data?.admin) {
          return {
            ok: false,
            error:
              res.data?.error ||
              (res.isGatewayRestart
                ? 'Server is starting up. Please click Sign In again in 2 seconds.'
                : 'Invalid credentials.'),
            code: res.data?.code,
          };
        }
        setAdminToken(res.data.token);
        setAdminUser(res.data.admin);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Unable to connect to admin authentication service right now. Please try again.',
          code: 'NETWORK_ERROR',
        };
      } finally {
        setIsAdminLoading(false);
      }
    },
    []
  );

  const adminBootstrap = useCallback(
    async (payload: {
      email: string;
      password: string;
      confirmPassword: string;
    }): Promise<AuthActionResult> => {
      setIsAdminLoading(true);
      try {
        const res = await fetchJsonWithRetry<{
          token?: string;
          admin?: AuthUser;
          error?: string;
          code?: string;
        }>('/api/admin/auth/bootstrap', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify(payload),
        });
        if (!res.ok || !res.data?.token || !res.data?.admin) {
          return {
            ok: false,
            error: res.data?.error || 'Could not configure admin account.',
            code: res.data?.code,
          };
        }
        setAdminToken(res.data.token);
        setAdminUser(res.data.admin);
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'Unable to connect during initial admin setup. Please try again.',
          code: 'NETWORK_ERROR',
        };
      } finally {
        setIsAdminLoading(false);
      }
    },
    []
  );

  const adminLogout = useCallback(async () => {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // Ignore network errors
    }
    setAdminToken(null);
    setAdminUser(null);
  }, []);

  const adminFetch = useCallback(
    async (url: string, init?: RequestInit): Promise<Response> => {
      const headers = buildAuthHeaders(adminToken, init?.headers);
      const res = await fetch(url, {
        ...init,
        credentials: 'include',
        headers,
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminUser(null);
      }
      return res;
    },
    [adminToken]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        orders,
        isAuthenticated: Boolean(user),
        isLoading,
        isCustomerInitializing,
        register,
        login,
        logout,
        refreshProfile,
        updateProfile,
        recordOrder,
        requestPasswordReset,
        adminUser,
        isAdminAuthenticated: Boolean(adminUser && adminUser.role === 'admin'),
        isAdminInitializing,
        isAdminLoading,
        fetchAdminStatus,
        adminLogin,
        adminBootstrap,
        adminLogout,
        adminFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function useAdminAuth() {
  const ctx = useAuth();
  return {
    adminUser: ctx.adminUser,
    isAdminAuthenticated: ctx.isAdminAuthenticated,
    isAdminInitializing: ctx.isAdminInitializing,
    isAdminLoading: ctx.isAdminLoading,
    fetchAdminStatus: ctx.fetchAdminStatus,
    adminLogin: ctx.adminLogin,
    adminBootstrap: ctx.adminBootstrap,
    adminLogout: ctx.adminLogout,
    adminFetch: ctx.adminFetch,
  };
}
