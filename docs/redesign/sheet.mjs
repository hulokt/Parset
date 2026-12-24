// Puts several screenshots side by side for a quick look.  node docs/redesign/sheet.mjs <dir> <out> <height> name name ...
import sharp from 'sharp';
const [dir, out, height, ...names] = process.argv.slice(2), H = Number(height), parts = []; let x = 0;
for (const name of names) { const input = await sharp(`${dir}/${name}.png`).resize({ height: H }).toBuffer({ resolveWithObject: true }); parts.push({ input: input.data, left: x, top: 0 }); x += input.info.width + 10; }
await sharp({ create: { width: x, height: H, channels: 3, background: '#ff00ff' } }).composite(parts).png().toFile(`${dir}/${out}.png`);
