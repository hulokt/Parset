import { readdirSync } from 'node:fs';
/** The tutorials with these ids, or all of them. */
export async function pick(ids) {
  const files = readdirSync(new URL('../../tutorials/', import.meta.url)).filter(name => name.endsWith('.mjs')).sort(), all = [];
  for (const file of files) all.push(...[(await import(`../../tutorials/${file}`)).default].flat());
  const unknown = ids.filter(id => !all.some(item => item.id === id)); if (unknown.length) throw new Error(`No tutorial called ${unknown.join(', ')}. There is: ${all.map(item => item.id).join(', ')}`);
  return ids.length ? ids.map(id => all.find(item => item.id === id)) : all;
}
