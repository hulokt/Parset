// Draws the sample score report to a picture, so the video can show the page the app is reading.
import { writeFileSync } from 'node:fs';
import { ROOT, host } from './common.mjs';
const { chromium } = await import('playwright'), { pdf } = await import('./report.mjs');
const site = await host(ROOT), browser = await chromium.launch(), page = await browser.newPage();
await page.goto(`${site.url}/index.html`);
const data = await page.evaluate(async bytes => {
  const pdfjs = await import('/node_modules/pdfjs-dist/legacy/build/pdf.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '/node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs';
  const first = await (await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise).getPage(1), view = first.getViewport({ scale: 2.4 }), canvas = document.createElement('canvas');
  canvas.width = view.width; canvas.height = 665; const context = canvas.getContext('2d'); context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height); // the top of the page: scores and the first row of bars
  await first.render({ canvasContext: context, viewport: view }).promise; return canvas.toDataURL('image/png');
}, [...pdf.buffer]);
writeFileSync(new URL('../work/report.png', import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
await browser.close(); await site.close();
