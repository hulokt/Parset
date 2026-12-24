// A meeting link the host shares. Only well-known meeting services, so a room can never send anyone to a stranger's site.
const SERVICES = [['zoom.us', 'Zoom'], ['meet.google.com', 'Google Meet'], ['teams.microsoft.com', 'Teams'], ['teams.live.com', 'Teams'], ['discord.gg', 'Discord'], ['discord.com', 'Discord'], ['whereby.com', 'Whereby'], ['meet.jit.si', 'Jitsi']];
const read = value => { try { return new URL(/^https?:/i.test(value) ? value : `https://${value}`); } catch { return null; } };
export function callService(value) {
  const url = typeof value === 'string' && value.length <= 600 ? read(value.trim()) : null;
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  return SERVICES.find(([host]) => url.hostname === host || url.hostname.endsWith(`.${host}`))?.[1] ?? null;
}
export const cleanCall = value => callService(value) ? read(value.trim()).href : null;
