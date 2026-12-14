// Turns question HTML into pdfmake blocks for Question Bank PDF export.
import htmlToPdfmake from 'html-to-pdfmake';
import { sanitizeQuestionHtml } from '../sanitizeQuestionHtml';

const IMAGE_FETCH_TIMEOUT_MS = 15_000;

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image data'));
    reader.readAsDataURL(blob);
  });
}

export async function fetchImageAsDataUrl(src, timeoutMs = IMAGE_FETCH_TIMEOUT_MS) {
  const url = String(src || '').trim();
  if (!url) throw new Error('Missing image URL');
  if (url.startsWith('data:')) return url;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, mode: 'cors' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    return await blobToDataUrl(blob);
  } finally {
    clearTimeout(timer);
  }
}

function loadImageElement(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load failed'));
    img.src = url;
  });
}

// pdfmake can't use inline SVG, so draw it to a canvas and export as PNG.
async function rasterizeSvgElement(svgEl) {
  const clone = svgEl.cloneNode(true);
  if (!clone.getAttribute('xmlns')) {
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  }
  const svgString = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImageElement(url);
    const width = Number.parseFloat(clone.getAttribute('width') || '') || img.naturalWidth || 420;
    const height = Number.parseFloat(clone.getAttribute('height') || '') || img.naturalHeight || 220;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

// pdfmake doesn't render MathML — fall back to alttext or plain text.
function mathFallbackText(mathEl) {
  const alttext = mathEl.getAttribute('alttext') || mathEl.getAttribute('aria-label');
  if (alttext) return alttext.trim();
  const annotation = mathEl.querySelector('annotation, annotation-xml');
  if (annotation?.textContent?.trim()) return annotation.textContent.trim();
  const text = mathEl.textContent?.replace(/\s+/g, ' ').trim();
  return text || '[math expression]';
}

/** Row labels use <th scope="row"> in source HTML but should render as normal-weight body cells. */
function normalizeTableElementsForPdf(container) {
  for (const th of Array.from(container.querySelectorAll('tbody th[scope="row"], tbody th'))) {
    const td = document.createElement('td');
    td.innerHTML = th.innerHTML;
    for (const attr of Array.from(th.attributes)) {
      if (attr.name === 'scope') continue;
      td.setAttribute(attr.name, attr.value);
    }
    th.replaceWith(td);
  }

  for (const th of Array.from(container.querySelectorAll('thead th, th[scope="col"]'))) {
    if (!th.querySelector('strong, b')) {
      th.style.fontWeight = '400';
    }
  }
}

// Fix up HTML before pdfmake sees it: swap math/SVG/images and tweak table headers.
async function preprocessHtmlForPdf(html, warnings) {
  const safe = sanitizeQuestionHtml(html);
  if (!safe) return '';

  const container = document.createElement('div');
  container.innerHTML = safe;

  for (const mathEl of Array.from(container.querySelectorAll('math'))) {
    const span = document.createElement('span');
    span.textContent = mathFallbackText(mathEl);
    mathEl.replaceWith(span);
  }

  for (const svgEl of Array.from(container.querySelectorAll('svg'))) {
    try {
      const dataUrl = await rasterizeSvgElement(svgEl);
      const img = document.createElement('img');
      img.src = dataUrl;
      img.setAttribute('width', '420');
      svgEl.replaceWith(img);
    } catch {
      warnings.push('Could not render inline graph (SVG).');
      const span = document.createElement('span');
      span.textContent = '[graph unavailable]';
      svgEl.replaceWith(span);
    }
  }

  for (const imgEl of Array.from(container.querySelectorAll('img'))) {
    const src = imgEl.getAttribute('src');
    if (!src || src.startsWith('data:')) continue;
    try {
      const dataUrl = await fetchImageAsDataUrl(src);
      imgEl.setAttribute('src', dataUrl);
    } catch {
      warnings.push(`Could not load image: ${src}`);
      const span = document.createElement('span');
      span.textContent = '[image unavailable]';
      imgEl.replaceWith(span);
    }
  }

  normalizeTableElementsForPdf(container);

  return container.innerHTML;
}

export async function htmlToPdfmakeContent(html, warnings = []) {
  const processed = await preprocessHtmlForPdf(html, warnings);
  if (!processed) return [];

  const converted = htmlToPdfmake(processed, {
    window,
    tableAutoSize: true,
    defaultStyles: {
      p: { margin: [0, 0, 0, 4], fontSize: 10, lineHeight: 1.25 },
      li: { margin: [0, 0, 0, 2], fontSize: 10 },
      table: { margin: [0, 4, 0, 8] },
      th: { fontSize: 9 },
      td: { fontSize: 9 },
    },
  });

  if (Array.isArray(converted)) return converted;
  if (converted?.content && Array.isArray(converted.content)) return converted.content;
  if (converted) return [converted];
  return [];
}
