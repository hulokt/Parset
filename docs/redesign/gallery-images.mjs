// Sets each homepage screen on a lit, coloured backdrop for the "Inside Parset" carousel.
//   node docs/redesign/gallery-images.mjs      (run after story-shots.mjs)
import sharp from 'sharp';
const dir = 'public/images/homepage/', W = 1800, H = 1125, SW = 1420, SH = Math.round(SW * 1350 / 2160), X = (W - SW) / 2, Y = (H - SH) / 2;
// base, then one soft light
const LOOKS = { today: ['#1d3fae', '#4a74ff'], quiz: ['#0a5a45', '#17906c'], result: ['#8d2440', '#c94862'], review: ['#54409f', '#8468e8'], room: ['#a8481a', '#ea7a3f'], analytics: ['#8a5a00', '#d99a1e'], messages: ['#234a5e', '#4d86a3'], call: ['#0b4f6c', '#1b86ad'] };
const light = (id, cx, cy, r, color) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}"><stop stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
for (const [name, [base, a]] of Object.entries(LOOKS)) {
  const backdrop = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>${light('a', 420, 120, 1300, a)}
    <filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .05 0"/></filter></defs>
    <rect width="100%" height="100%" fill="${base}"/><rect width="100%" height="100%" fill="url(#a)"/><rect width="100%" height="100%" filter="url(#n)"/></svg>`);
  const shadow = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${X}" y="${Y + 34}" width="${SW}" height="${SH}" rx="30" fill="#000" fill-opacity=".5"/></svg>`)).blur(34).png().toBuffer();
  const screen = await sharp(`${dir}screen-${name}.webp`).resize(SW, SH).composite([{ input: Buffer.from(`<svg width="${SW}" height="${SH}"><rect width="${SW}" height="${SH}" rx="22"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
  const rim = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect x="${X - 9}" y="${Y - 9}" width="${SW + 18}" height="${SH + 18}" rx="31" fill="#fff" fill-opacity=".26"/></svg>`);
  const { size } = await sharp(backdrop).composite([{ input: shadow }, { input: rim }, { input: screen, left: X, top: Math.round(Y) }]).webp({ quality: 80, smartSubsample: true }).toFile(`${dir}gallery-${name}.webp`);
  console.log(name, size);
}
