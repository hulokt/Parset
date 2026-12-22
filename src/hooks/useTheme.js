import { useSyncExternalStore } from 'react';
import { THEME_KEY } from '../app/theme';

const subscribe = listener => { window.addEventListener(THEME_KEY, listener); return () => window.removeEventListener(THEME_KEY, listener); };

/** 'light' or 'dark', updated as soon as the appearance changes. */
export default function useTheme() {
  return useSyncExternalStore(subscribe, () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light', () => 'light');
}
