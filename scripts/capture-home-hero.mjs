import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

await mkdir("docs/homepage-review", { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1792, height: 864 },
  deviceScaleFactor: 1,
  reducedMotion: "reduce",
});
await context.addInitScript(() => {
  localStorage.setItem("satlog:cookieConsent", "accepted");
});

const page = await context.newPage();
page.setDefaultTimeout(60_000);

await page.goto("http://localhost:5173/home", { waitUntil: "commit" });
await page.waitForSelector(".home-hero", { state: "attached", timeout: 60_000 });
await page.waitForTimeout(1200);

const targets = [
  { name: "hero-refine-1792x864.png", width: 1792, height: 864 },
  { name: "hero-refine-1440x900.png", width: 1440, height: 900 },
  { name: "hero-refine-1366x768.png", width: 1366, height: 768 },
  { name: "hero-refine-390x844.png", width: 390, height: 844 },
];

for (const target of targets) {
  await page.setViewportSize({ width: target.width, height: target.height });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(600);

  const checks = await page.evaluate(() => {
    const hero = document.querySelector(".home-hero");
    const h1 = hero?.querySelector(".home-hero-headline");
    const cta = hero?.querySelector(".home-hero-cta");
    const left = hero?.querySelector(".home-hero-left");
    const right = hero?.querySelector(".home-hero-right");
    const path = hero?.querySelector(".home-hero-horizon__edge");
    const svg = hero?.querySelector(".home-hero-horizon");
    const hr = hero?.getBoundingClientRect();
    let peakY = null;
    let gap = null;
    if (path && svg && hr && h1) {
      const ctm = path.getScreenCTM();
      const pt = svg.createSVGPoint();
      pt.x = 900;
      pt.y = 560;
      peakY = Math.round(pt.matrixTransform(ctm).y - hr.top);
      gap = peakY - Math.round(h1.getBoundingClientRect().bottom - hr.top);
    }
    return {
      overflow:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth + 1,
      cta: cta?.textContent?.replace(/\s+/g, " ").trim() ?? null,
      ctaBg: cta ? getComputedStyle(cta).backgroundColor : null,
      colGap:
        left && right
          ? Math.round(
              right.getBoundingClientRect().left -
                left.getBoundingClientRect().right
            )
          : null,
      peakY,
      gap,
      hasMark: Boolean(hero?.querySelector(".home-hero-headline__mark")),
      wordHidden:
        getComputedStyle(
          hero?.querySelector(".home-hero-background-word-wrap") || document.body
        ).display === "none",
    };
  });

  await page.screenshot({
    path: `docs/homepage-review/${target.name}`,
    fullPage: false,
    animations: "disabled",
  });
  console.log(target.name, JSON.stringify(checks));
}

await browser.close();
