let quiet;
const pause = time => new Promise(done => setTimeout(done, time));
/** After the next frame, or shortly after in a tab that is not visible. */
const drawn = () => Promise.race([new Promise(done => requestAnimationFrame(() => setTimeout(done))), pause(100)]);
/** Entrances that end. Looping ones, such as the subject strip, are left out. */
const entrances = () => (document.getAnimations?.() ?? []).filter(item => Number.isFinite(item.effect?.getComputedTiming().endTime)).map(item => item.finished);

/** After the page has loaded and its entrance has played undisturbed, or at the first sign that someone is using the page. */
export const whenQuiet = () => quiet ??= new Promise(done => {
  const signs = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel', 'scroll'];
  const finish = () => { signs.forEach(name => window.removeEventListener(name, finish)); done(); };
  signs.forEach(name => window.addEventListener(name, finish, { passive: true }));
  const idle = async () => {
    await Promise.race([Promise.allSettled(entrances()), pause(2500)]);
    if (window.requestIdleCallback) window.requestIdleCallback(finish, { timeout: 1000 }); else setTimeout(finish, 100);
  };
  if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
});

/** True when the HTML of this page came with its content already in place. */
export const prerendered = typeof document !== 'undefined' && Boolean(document.getElementById('root')?.dataset.page);

/** The page starts with only its first screen laid out (scripts/prerender.mjs). The rest follows one section at a time, so nothing stutters. */
export async function layOutTheRest() {
  const root = document.documentElement;
  if (!('firstScreen' in root.dataset)) return;
  const sections = [...document.querySelectorAll('#home-main > :not(#home-hero), .home > footer')];
  for (const section of sections) { section.style.contentVisibility = 'visible'; await drawn(); }
  delete root.dataset.firstScreen;
  for (const section of sections) section.style.removeProperty('content-visibility');
}

/** Links work without any script. A button pressed before React has reached it is pressed again once it can answer. */
export function keepEarlyClicks() {
  const ready = button => Object.keys(button).some(key => key.startsWith('__reactProps$'));
  document.addEventListener('click', event => {
    const button = event.target.closest?.('#root button');
    if (!button || ready(button)) return;
    let tries = 200;
    const again = () => { if (!button.isConnected) return; if (ready(button)) setTimeout(() => button.click()); else if (tries--) setTimeout(again, 50); };
    // React may have caught up during this very click and answered it already.
    setTimeout(() => { if (!ready(button)) again(); });
  }, true);
}
