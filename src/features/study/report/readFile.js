// Loaded only when a student chooses a file, so pdf.js never slows the rest of the app.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { LIMITS, extractPages } from './extract';
import { parseReport } from './parse';

pdfjs.GlobalWorkerOptions.workerSrc = worker;

/** @returns {{result, showPage(number, canvas), close()}} */
export async function readReportFile(file) {
  if (file.size > LIMITS.bytes) throw Object.assign(new Error('too_large'), { code: 'too_large' });
  const { pages, document } = await extractPages(new Uint8Array(await file.arrayBuffer()), pdfjs);
  const close = () => { void document.destroy?.(); void document.loadingTask?.destroy(); };
  try {
    return { result: parseReport(pages), close,
      async showPage(number, canvas) {
        const page = await document.getPage(number), view = page.getViewport({ scale: 1.6 });
        canvas.width = view.width; canvas.height = view.height;
        await page.render({ canvas, viewport: view }).promise;
      } };
  } catch (error) { close(); throw error; }
}
