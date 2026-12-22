import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { routes } from "../src/app/routes.js";
import { brand } from "../src/branding/brand.js";
import { getPublicMeta, publicCanonical, staticPublicPaths } from "../src/publicSite/metadata.js";

const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[character]);

export default function publicSiteMetadata() {
  let outDir;
  return {
    name: "parset-public-metadata",
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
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
      const indexable = staticPublicPaths.filter((path) => getPublicMeta(path).indexable);
      const paths = ["/", ...indexable];
      // Serve /home directly on static hosts while keeping / as the canonical URL.
      const homeDir = resolve(outDir, routes.home.slice(1));
      await mkdir(homeDir, { recursive: true });
      await Promise.all([
        writeFile(resolve(homeDir, "index.html"), index),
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
          const html = index
            .replace(/\s*<title>[^<]*<\/title>/, "")
            .replace(/\s*<meta\s+(?:name="(?:description|twitter:title|twitter:description)"|property="og:(?:url|title|description)")[^>]*\/?>/g, "")
            .replace(/\s*<link rel="canonical"[^>]*>/, "")
            .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/, "")
            .replace("</head>", `${meta}\n  </head>`)
            .replace('<div id="root"></div>', `<div id="root"></div>\n    <noscript><main><h1>${escapeHtml(data.heading)}</h1><p>${description}</p><p><a href="/">${escapeHtml(brand.homeLabel)}</a> · <a href="/help/">Help center</a></p></main></noscript>`);
          const file = resolve(outDir, path.slice(1), "index.html");
          await mkdir(dirname(file), { recursive: true });
          await writeFile(file, html);
        }),
        writeFile(resolve(outDir, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((path) => `  <url><loc>${publicCanonical(path)}</loc></url>`).join("\n")}\n</urlset>\n`),
      ]);
    },
  };
}
