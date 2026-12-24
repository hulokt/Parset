// Smaller copies of the pictures that public pages show first.  node docs/redesign/web-images.mjs
import { statSync } from 'node:fs';
import sharp from 'sharp';
const home = 'public/images/homepage/', brand = 'public/branding/', made = [];
const save = async (image, file) => { await image.toFile(file); made.push([file, statSync(file).size]); };
// The gap between 1280 and 1920, for ordinary laptop screens.
await save(sharp(`${home}hero-library-2560.avif`).resize(1600).avif({ quality: 55, effort: 6 }), `${home}hero-library-1600.avif`);
// Tall phones never see the sides of the phone photograph. Cutting whole 64px blocks of the encoder keeps the rest as it was.
await save(sharp(`${home}hero-library-mobile-960.avif`).extract({ left: 64, top: 0, width: 832, height: 1400 }).avif({ quality: 50, effort: 7 }), `${home}hero-library-tall-832.avif`);
// The large wordmark and the small logos keep their edges: the shape lives in the alpha channel, saved close to lossless.
for (const width of [720, 1280, 1800]) await save(sharp(`${brand}Parset_logo_White.png`).resize(width).webp({ quality: 80, alphaQuality: 80, effort: 6, smartSubsample: true }), `${brand}parset-wordmark-white-${width}.webp`);
for (const color of ['white', 'black', 'blue']) for (const width of [192, 288]) await save(sharp(`${brand}Parset_logo_${color[0].toUpperCase()}${color.slice(1)}.png`).resize(width).webp({ quality: 92, alphaQuality: 95, effort: 6, smartSubsample: true }), `${brand}parset-logo-${color}-${width}.webp`);
// Photographs further down, for phones and small columns.
await save(sharp(`${home}academic-library.webp`).resize(480).webp({ quality: 78 }), `${home}academic-library-480.webp`);
await save(sharp(`${home}academic-study.webp`).resize(800).webp({ quality: 78 }), `${home}academic-study-800.webp`);
for (const [file, size] of made) console.log(size, file);
