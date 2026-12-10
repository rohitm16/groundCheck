import { useCallback, useEffect, useState } from 'react';

export type AppRoute = 'playground' | 'benchmarks' | 'results' | 'methodology';

const VALID_ROUTES = new Set<AppRoute>([
  'playground',
  'benchmarks',
  'results',
  'methodology',
]);

function parseHashRoute(): AppRoute {
  if (typeof window === 'undefined') {
    return 'playground';
  }
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0]?.trim().toLowerCase();
  if (raw && VALID_ROUTES.has(raw as AppRoute)) {
    return raw as AppRoute;
  }
  return 'playground';
}

export function useHashRoute(): [AppRoute, (next: AppRoute) => void] {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    const targetHash = `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setRoute(next);
  }, []);

  return [route, navigate];
}
