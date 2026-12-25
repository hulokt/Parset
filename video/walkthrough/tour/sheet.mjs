// Puts pictures side by side.  node tour/sheet.mjs out.jpg columns width files...
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
const [out, columns, width, ...files] = process.argv.slice(2).map((v, i) => i === 0 || i > 2 ? resolve(v) : v);
await import('./common.mjs'); const { chromium } = await import('playwright');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Number(width), height: 600 } });
await page.setContent(`<style>*{margin:0;box-sizing:border-box}body{display:grid;grid-template-columns:repeat(${columns},1fr);gap:6px;background:#777;font:700 17px sans-serif;color:#ff0}div{position:relative}img{width:100%;display:block}b{position:absolute;left:0;top:0;background:#000;padding:2px 6px}</style>${files.map(f => `<div><img src="data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${readFileSync(f).toString('base64')}"><b>${basename(f).replace(/\.\w+$/, '')}</b></div>`).join('')}`);
await page.waitForTimeout(400); await page.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 85 }); await browser.close();
