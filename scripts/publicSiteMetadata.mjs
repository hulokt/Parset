import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { routes } from "../src/app/routes.js";
import { brand } from "../src/branding/brand.js";
import { authPages, getPublicMeta, publicCanonical, staticPublicPaths } from "../src/publicSite/metadata.js";
import { homeGuard, loadRenderer, shellGuard, stylesOf, withoutScripts } from "./prerender.mjs";

const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

const emptyRoot = '<div id="root"></div>';
const addToHead = (html, lines) => html.replace("</head>", () => `${lines.filter(Boolean).join("\n")}\n  </head>`);

export default function publicSiteMetadata() {
  let outDir, config;
  return {
    name: "parset-public-metadata",
    configResolved(resolved) { config = resolved; outDir = resolve(config.root, config.build.outDir); },
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        const fields = {
          name: brand.name, origin: brand.origin, favicon: brand.favicon, touchIcon: brand.touchIcon,
          paper: brand.colors.paper, ...brand.metadata, image: `${brand.origin}${brand.metadata.image}`,
        };
        return html.replace(/\{\{brand:(\w+)\}\}/g, (_, field) => escapeHtml(fields[field]));
      },
    },
    async writeBundle(_, bundle) {
      const index = bundle["index.html"]?.source;
      if (typeof index !== "string") return;
      if (!index.includes(emptyRoot)) throw new Error("Prerender: index.html has no empty #root");
      const { render, clean } = await loadRenderer({ root: config.root, define: { __BUILD_YEAR__: config.define.__BUILD_YEAR__ } });
      // The font is asked for with the page, so text is never drawn twice.
      const font = Object.keys(bundle).find((file) => /geist-latin-wght-normal.*\.woff2$/.test(file));
      const styles = {
        home: stylesOf(bundle, ["/src/app/LandingPage.jsx", "/src/components/homepage/HomeSections.jsx", "/src/components/homepage/HomeFooter.jsx"]),
        information: stylesOf(bundle, ["/src/app/PublicSite.jsx", "/src/publicSite/PublicPolicies.jsx", "/src/features/tutorials/Learn.jsx"]),
      };
      // The same HTML and stylesheets React would have produced, already in place.
      const fill = async (html, pathname, kind, extra) => {
        const content = await render(pathname);
        return addToHead(html, [
          font && `    <link rel="preload" as="font" type="font/woff2" href="/${font}" crossorigin />`,
          // Styles travel inside the page: nothing has to be fetched before the first screen can be drawn.
          `    <style>${styles[kind].map((file) => String(bundle[file].source).trim()).join("\n").replace(/<\/style/gi, "<\\/style")}</style>`,
          // Tells Vite's loader these are here already. A disabled stylesheet is never downloaded, as long as the browser first meets it through a script.
          `    <script>${JSON.stringify(styles[kind].map((file) => `/${file}`))}.forEach(function (href) { var link = document.createElement("link"); link.rel = "stylesheet"; link.disabled = true; link.setAttribute("disabled", ""); link.href = href; document.head.appendChild(link); });</script>`, extra,
        ]).replace(emptyRoot, () => `<div id="root" data-page="${kind}">${content}</div>`);
      };
      const home = (await fill(index, "/", "home", withoutScripts)).replace(/<meta charset="UTF-8" \/>/, (tag) => `${tag}\n${homeGuard}`);
      // An empty page for everything behind an address: signed-in pages, sign-in returns, a quiz to resume.
      const shell = index.replace(/<meta charset="UTF-8" \/>/, (tag) => `${tag}\n${shellGuard}`)
        .replace(/\s*<link rel="canonical"[^>]*>/, "").replace("</head>", '  <meta name="robots" content="noindex, follow" />\n  </head>');
      const indexable = staticPublicPaths.filter((path) => getPublicMeta(path).indexable);
      const paths = ["/", ...indexable];
      // Serve /home directly on static hosts while keeping / as the canonical URL.
      const homeDir = resolve(outDir, routes.home.slice(1));
      await mkdir(homeDir, { recursive: true });
      const shellDir = resolve(outDir, "app");
      await mkdir(shellDir, { recursive: true });
      await Promise.all([
        writeFile(resolve(outDir, "index.html"), home),
        writeFile(resolve(shellDir, "index.html"), shell),
        writeFile(resolve(homeDir, "index.html"), home),
        ...staticPublicPaths.map(async (path) => {
          const data = getPublicMeta(path);
          const url = publicCanonical(path);
          const title = escapeHtml(data.title);
          const description = escapeHtml(data.description);
          const meta = [
            `    <title>${title}</title>`,
            `    <meta name="description" content="${description}" />`,
            `    <link rel="canonical" href="${url}" />`,
            `    <meta property="og:url" content="${url}" />`,
            `    <meta property="og:title" content="${title}" />`,
            `    <meta property="og:description" content="${description}" />`,
            `    <meta name="twitter:title" content="${title}" />`,
            `    <meta name="twitter:description" content="${description}" />`,
            ...(!data.indexable ? ['    <meta name="robots" content="noindex, follow" />'] : []),
          ].join("\n");
          const signIn = Object.hasOwn(authPages, path);
          const page = index
            .replace(/\s*<title>[^<]*<\/title>/, "")
            .replace(/\s*<meta\s+(?:name="(?:description|twitter:title|twitter:description)"|property="og:(?:url|title|description)")[^>]*\/?>/g, "")
            .replace(/\s*<link rel="canonical"[^>]*>/, "")
            .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "")
            .replace("</head>", `${meta}\n  </head>`);
          // Sign-in pages stay empty until the app starts. Every other page is complete.
          const html = signIn
            ? page.replace(emptyRoot, () => `${emptyRoot}\n    <noscript><main><h1>${escapeHtml(data.heading)}</h1><p>${description}</p><p><a href="/">${escapeHtml(brand.homeLabel)}</a> · <a href="/help/">Help center</a></p></main></noscript>`)
            : await fill(page, `${path}/`, "information");
          const file = resolve(outDir, path.slice(1), "index.html");
          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, html);
        }),
        writeFile(resolve(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${publicCanonical(path)}</loc></url>`).join("\n")}\n</urlset>\n`),
      ]);
      await clean();
    },
  };
}
