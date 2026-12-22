// Produce the web and print sizes from the supplied PNGs without rewriting the originals.
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { brand } from "../src/branding/brand.js";

const file = path => fileURLToPath(new URL(`../public${path}`, import.meta.url));

for (const [color, source] of Object.entries(brand.logos)) {
  await sharp(file(source))
    .resize(360, 120, { fit: "contain", background: "transparent" })
    .png({ compressionLevel: 9 })
    .toFile(file(brand.smallLogos[color]));
}

// Allow space around the entire wordmark for social sites that crop link previews.
await sharp(file(brand.logos.blue))
  .resize(900, 300, { fit: "contain", background: "white" })
  .flatten({ background: "white" })
  .extend({ top: 165, bottom: 165, left: 150, right: 150, background: "white" })
  .png({ compressionLevel: 9 })
  .toFile(file(brand.metadata.image));
