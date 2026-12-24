// What has been watched. Always kept in this browser, and with the account when someone is signed in.
import { useSyncExternalStore } from 'react';

export const DONE = -1, NONE = {};
const listeners = new Set(), key = () => `parset:tutorials:${account.userId ?? 'guest'}`;
let account = { userId: null, save: null }, seen = null, unsaved = false;
const read = () => { try { const value = JSON.parse(localStorage.getItem(key())); return value && typeof value === 'object' ? value : {}; } catch { return {}; } };
const now = () => seen ??= read();
const set = next => { seen = next; try { localStorage.setItem(key(), JSON.stringify(next)); } catch { /* storage may be blocked */ } listeners.forEach(notify => notify()); };
/** Watched beats half watched, and further beats less far. */
export function merge(a, b) { const out = { ...a }; for (const [id, value] of Object.entries(b ?? {})) if (Number.isInteger(value)) out[id] = out[id] === DONE || value === DONE ? DONE : Math.max(out[id] ?? 0, value); return out; }

/** Called by the signed-in shell. `saved` is what the account already holds, `save` writes it back. */
export function followAccount(userId, saved, save) {
  if (account.userId !== userId) { account = { userId, save }; seen = null; unsaved = false; }
  account.save = save;
  const all = merge(now(), saved), different = JSON.stringify(all) !== JSON.stringify(seen);
  if (different || listeners.size) set(all);
  if (save && JSON.stringify(merge(saved ?? {}, all)) !== JSON.stringify(saved ?? {})) { unsaved = true; }
}
export function mark(id, value) {
  const before = now()[id], next = before === DONE ? DONE : value;
  if (before === next) return;
  set({ ...now(), [id]: next }); unsaved = true;
}
/** Sends it to the account. Called when a video stops, so watching never writes every second. */
export function keep() { if (unsaved && account.save) { unsaved = false; account.save(now()); } }
export const useWatched = () => useSyncExternalStore(notify => { listeners.add(notify); return () => listeners.delete(notify); }, now, () => NONE);
/** Where to continue, or 0 to start from the beginning. */
export const resumeAt = (watched, item) => { const at = watched[item.id]; return at > 4 && at < item.seconds - 4 ? at : 0; };
