import { useEffect } from 'react';
import type { ThemeChoice } from '../types';

export function useTheme(theme: ThemeChoice) {
  useEffect(() => {
    try {
      localStorage.setItem('myday.theme', theme);
    } catch {
      /* only affects the first paint */
    }
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);
}
