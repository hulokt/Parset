// Public pages arrive as finished HTML (scripts/prerender.mjs). These helpers let React take over without disturbing it.
import { useSyncExternalStore } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { prerendered, whenQuiet } from './quiet';

export { prerendered };

export function mount(page) {
  const root = document.getElementById('root');
  if (prerendered) hydrateRoot(root, page);
  else createRoot(root).render(page);
}

/** For parts below the first screen: their HTML is already there, so their code can wait. Without prerendered HTML it loads at once. */
export const afterFirstScreen = load => prerendered ? whenQuiet().then(load) : load();

const never = () => () => {};
/** False while React is matching prerendered HTML, true right after and in any page drawn in the browser. */
export const useInBrowser = () => useSyncExternalStore(never, () => true, () => false);
