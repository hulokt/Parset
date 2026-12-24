// Remembers which signed-in page someone asked for, so signing in takes them there instead of Home.
import { routes } from './routes';

const KEY = 'parset:returnTo', MAX_AGE = 30 * 60_000;
const PAGES = [routes.today, routes.plan, routes.selector, routes.drills, routes.reviewMistakes, routes.questions, routes.history, routes.quiz, routes.analytics, routes.calendar, routes.messages, routes.studyTogether, routes.profile, routes.account, routes.admin];
let leaving = false;

/** Only this app's own pages. Anything that could lead to another site is refused. */
export function safePath(path) {
  if (typeof path !== 'string' || path.length > 500 || !path.startsWith('/') || /^\/[/\\]|[\\\u0000-\u001f]/.test(path)) return null;
  const { origin, pathname, search, hash } = new URL(path, window.location.origin);
  if (origin !== window.location.origin || !PAGES.some(page => pathname === page || pathname.startsWith(`${page}/`))) return null;
  return pathname + search + hash;
}
export function rememberReturnTo(path) {
  if (leaving || !safePath(path)) return;
  try { sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() })); } catch { /* storage may be blocked */ }
}
export function returnTo() {
  try { const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); if (saved && Date.now() - saved.at < MAX_AGE) return safePath(saved.path) ?? routes.today; } catch { /* fall through */ }
  return routes.today;
}
export function clearReturnTo() { try { sessionStorage.removeItem(KEY); } catch { /* storage may be blocked */ } }
/** Signing out on purpose should not bring the next person back to this page. */
export function forgetPage() { leaving = true; clearReturnTo(); }
