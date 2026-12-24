// The tutorials, as the video workspace made them (video/scripts/render.mjs).
import library from './library.js';
import { DONE, resumeAt } from './progress';

/** The one order there is. The library, Previous, Up next and where to continue all read it from here; the video workspace sets it. */
export const TUTORIALS = Object.entries(library).map(([id, item]) => ({ id, ...item }));
export const CATEGORIES = [...new Set(TUTORIALS.map(item => item.category))];
export const tutorial = id => Object.hasOwn(library, id) ? { id, ...library[id] } : null;
export const place = id => TUTORIALS.findIndex(item => item.id === id);
export const before = id => TUTORIALS[place(id) - 1] ?? null;
export const after = id => TUTORIALS[place(id) + 1] ?? null;
/** What to open for someone who has not chosen: a video they left halfway, or else the first they have not watched. */
export const toWatch = watched => TUTORIALS.find(item => resumeAt(watched, item)) ?? TUTORIALS.find(item => watched[item.id] !== DONE) ?? TUTORIALS[0];
export const file = (item, kind) => `/tutorials/${item.id}.${kind}?v=${item.version}`;
export const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const spoken = seconds => { const minutes = Math.floor(seconds / 60), rest = Math.round(seconds % 60); return [minutes && `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`, rest && `${rest} seconds`].filter(Boolean).join(' '); };
export function search(query, category = '', words = {}) {
  const wanted = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  return TUTORIALS.filter(item => (!category || item.category === category) && wanted.every(word => `${item.title} ${item.category} ${item.description} ${(words[item.id] ?? []).map(line => line[1]).join(' ')}`.toLowerCase().includes(word)));
}
