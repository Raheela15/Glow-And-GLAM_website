import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type RoutePath =
  | '/'
  | '/shop'
  | '/product'
  | '/cart'
  | '/checkout'
  | '/register'
  | '/login'
  | '/account'
  | '/admin'
  | '/admin/login'
  | '/admin/dashboard';

export interface RouteLocation {
  pathname: string;
  search: string;
  hash: string;
}

interface RouterContextValue {
  location: RouteLocation;
  navigate: (to: string) => void;
  getSearchParam: (key: string) => string | null;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function parseTarget(to: string): RouteLocation {
  const url = new URL(to, window.location.origin);
  return {
    pathname: url.pathname || '/',
    search: url.search || '',
    hash: url.hash || '',
  };
}

export function RouterProvider({ children }: { children: React.ReactNode }) {
  const [location, setLocation] = useState<RouteLocation>(() => ({
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
    hash: window.location.hash || '',
  }));

  useEffect(() => {
    const onPopState = () => {
      setLocation({
        pathname: window.location.pathname || '/',
        search: window.location.search || '',
        hash: window.location.hash || '',
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [location.pathname, location.search, location.hash]);

  const navigate = useCallback((to: string) => {
    const next = parseTarget(to);
    const fullUrl = `${next.pathname}${next.search}${next.hash}`;
    window.history.pushState({}, '', fullUrl);
    setLocation(next);
  }, []);

  const getSearchParam = useCallback(
    (key: string) => new URLSearchParams(location.search).get(key),
    [location.search]
  );

  return (
    <RouterContext.Provider value={{ location, navigate, getSearchParam }}>
      {children}
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterContextValue {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used within RouterProvider');
  return ctx;
}
