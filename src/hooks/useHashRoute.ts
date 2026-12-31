import { useEffect, useState } from 'react';

export const ROUTES = [
  'home', 'dashboard', 'tasks', 'calendar', 'appointments', 'progress',
  'finance', 'accounts', 'people', 'transactions', 'bills', 'donations', 'reports', 'settings', 'privacy',
] as const;
export type Route = (typeof ROUTES)[number];

const read = (): Route => {
  const hash = location.hash.slice(2) as Route;
  return ROUTES.includes(hash) ? hash : 'home';
};

/** Hash routing works from a file:// page, where the History API does not. */
export function useHashRoute(): Route {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
