import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import react from "@vitejs/plugin-react";
import { build } from "vite";

/** Builds src/app/prerender.jsx for Node and returns its render(pathname). */
export async function loadRenderer({ root, define }) {
  const outDir = resolve(root, "node_modules/.cache/parset-prerender");
  await build({
    root, define, configFile: false, logLevel: "error", plugins: [react()],
    ssr: { noExternal: true },
    build: {
      ssr: "src/app/prerender.jsx", outDir, emptyOutDir: true, copyPublicDir: false, minify: false, target: "node18",
      rollupOptions: { output: { entryFileNames: "prerender.mjs", chunkFileNames: "[name]-[hash].mjs" } },
    },
  });
  const { render } = await import(pathToFileURL(resolve(outDir, "prerender.mjs")).href);
  return { render, clean: () => rm(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}) };
}

/** The stylesheets of these source files, in the order the browser would have added them. */
export function stylesOf(bundle, sources) {
  const chunks = Object.values(bundle).filter((file) => file.type === "chunk"), seen = new Set(), styles = new Set();
  const visit = (chunk) => {
    if (!chunk || seen.has(chunk)) return;
    seen.add(chunk);
    chunk.imports.forEach((name) => visit(bundle[name]));
    chunk.viteMetadata?.importedCss.forEach((file) => styles.add(file));
  };
  for (const source of sources) {
    const chunk = chunks.find(({ facadeModuleId, moduleIds }) => facadeModuleId?.endsWith(source) || moduleIds.some((id) => id.endsWith(source)));
    if (!chunk) throw new Error(`Prerender: no built file contains ${source}`);
    visit(chunk);
  }
  return [...styles];
}

/** "/" also receives app links, sign-in returns and unfinished quizzes. Those go to the empty page in /app/ before anything here loads. */
export const homeGuard = `    <script>
      (function () {
        var search = location.search, hash = location.hash, saved = false;
        try { for (var i = 0; i < sessionStorage.length; i++) if (/^satlog:quiz:.+:resumeRoute$/.test(sessionStorage.key(i))) saved = true; } catch (error) { /* storage may be blocked */ }
        var target = search.slice(0, 2) === "?/" ? "/app/" + search
          : saved || new URLSearchParams(search).has("code") || new URLSearchParams(hash.slice(1)).has("access_token")
            ? "/app/?/" + location.pathname.slice(1) + (search ? "&" + search.slice(1).replace(/&/g, "~and~") : "") : "";
        if (!target) {
          // Lay out the first screen before the rest, unless the visitor returns to a place further down.
          var entry = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
          if (!hash && entry && entry.type === "navigate") document.documentElement.dataset.firstScreen = "";
          return;
        }
        document.documentElement.dataset.leaving = "";
        document.documentElement.style.visibility = "hidden";
        location.replace(target + hash);
      })();
    </script>
    <style>html[data-first-screen] :is(#home-main > :not(#home-hero), .home > footer) { content-visibility: auto; contain-intrinsic-size: auto 1200px; }</style>`;

/** /app/ opened without an address to restore is just the front page. */
export const shellGuard = `    <script>if (location.search.slice(0, 2) !== "?/") history.replaceState(null, "", "/" + location.search + location.hash);</script>`;

/** Without scripts nothing can reveal, count or open, so everything is simply shown. */
export const withoutScripts = `    <noscript><style>
      .home .reveal, .home .focus-text__word { opacity: 1 !important; transform: none !important; filter: none !important; }
      .home .pc-bars .pc-bars__bar i { height: var(--h) !important; }
      .home .pc-pace .pc-pace__bar { bottom: calc(var(--b) - max(14px, var(--h)) / 2) !important; height: max(14px, var(--h)) !important; }
      .home .pc-activity .pc-cell { opacity: 1 !important; }
      .home .home-skills circle + circle { stroke-dasharray: var(--value) 100 !important; }
      .home .home-gallery { height: auto !important; }
      .home .home-gallery__captions { gap: 16px; } .home .home-gallery__captions li { grid-area: auto; opacity: 1; }
      .home .voices__quotes { gap: 48px; } .home .voices figure { grid-area: auto; visibility: visible; opacity: 1; transform: none; }
      .home .home-faq__answer { grid-template-rows: 1fr; visibility: visible; }
      .home :is(.home-arrows, .voices__bar, .home-nav__menu, .home-schools__head button) { display: none; }
    </style></noscript>`;
