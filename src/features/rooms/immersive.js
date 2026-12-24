// A page can ask the workspace to step aside and give it the whole window.
import { createContext, useContext, useEffect } from 'react';

export const ImmersiveContext = createContext(() => {});
export function useImmersive(on) {
  const set = useContext(ImmersiveContext);
  useEffect(() => { if (!on) return undefined; set(true); return () => set(false); }, [on, set]);
}
