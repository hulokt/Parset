// Appearance preference: follow the device, or stay light or dark.
export const THEME_KEY = 'parset:theme';
const LEGACY_KEY = 'pesco:theme';
const device = () => window.matchMedia?.('(prefers-color-scheme: dark)');

export function getThemePreference() {
  try {
    const saved = localStorage.getItem(THEME_KEY) ?? localStorage.getItem(LEGACY_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch { return 'system'; }
}
export const resolveTheme = (preference = getThemePreference()) => preference === 'system' ? (device()?.matches ? 'dark' : 'light') : preference;

let lightOnly = 0;
/** The homepage is always light. Returns a function that gives the page its own setting back. */
export function keepLight() {
  lightOnly += 1; applyTheme();
  return () => { lightOnly -= 1; applyTheme(); };
}

export function applyTheme() {
  const theme = lightOnly ? 'light' : resolveTheme(), root = document.documentElement;
  if (root.dataset.theme === theme) return;
  root.dataset.theme = theme;
  window.dispatchEvent(new CustomEvent(THEME_KEY, { detail: theme }));
}
export function setThemePreference(preference) {
  try {
    if (preference === 'system') {
      // Clear the fallback too so a previous explicit preference cannot reappear.
      localStorage.removeItem(LEGACY_KEY);
      localStorage.removeItem(THEME_KEY);
    } else localStorage.setItem(THEME_KEY, preference);
  } catch { /* storage may be blocked */ }
  applyTheme();
}
/** Keeps the page in step with the device and with other tabs. */
export function watchTheme() {
  applyTheme();
  device()?.addEventListener?.('change', applyTheme);
  window.addEventListener('storage', event => { if (event.key === THEME_KEY || event.key === LEGACY_KEY) applyTheme(); });
}
