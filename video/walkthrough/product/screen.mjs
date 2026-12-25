// One way to open the app for recording: a 1920×1080 desktop at 100%, in the app's own dark theme.
export const VIEW = { width: 1920, height: 1080, scale: 1 };
export async function openPage(world, path, { name = 'maya', width = VIEW.width, height = VIEW.height } = {}) {
  const page = await world.open(name, path, { width, height, scale: VIEW.scale, theme: 'dark' });
  await page.context().addInitScript(() => localStorage.setItem('parset:theme', 'dark'));
  await page.reload({ timeout: 60000 });
  return page;
}
/** Stops a recording that is not in the dark theme. */
export const assertDark = async page => { const theme = await page.evaluate(() => document.documentElement.dataset.theme); if (theme !== 'dark') throw new Error(`Theme is ${theme}`); };
