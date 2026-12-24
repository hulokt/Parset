// Builds small synthetic report PDFs for tests. No real student report is used anywhere.
import { DOMAINS } from '../taxonomy';

const escape = text => text.replace(/[\\()]/g, char => `\\${char}`).replace(/–/g, '\\226');
export const text = (x, y, value, size = 11) => `BT /F1 ${size} Tf ${x} ${y} Td (${escape(value)}) Tj ET`;
export const bar = (x, y, filled, { boxes = 7, on = '0.12 0.2 0.45', off = '0.88 0.9 0.94', order } = {}) => Array.from({ length: boxes }, (_, index) => `${(order ? order[index] : index < filled) ? on : off} rg ${x + index * 26} ${y} 24 8 re f`).join('\n');

/** y grows upward here, as PDF does. */
export function makePdf(pages, { rotate = 0, matrix = '', size = '612 792' } = {}) {
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  for (const page of pages) {
    const content = matrix ? `${matrix} cm\n${page}` : page;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${size}] /Rotate ${rotate} /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`);
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  }
  let file = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => { const at = file.length; file += `${index + 1} 0 obj\n${body}\nendobj\n`; return at; });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(at => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return Uint8Array.from(file, char => char.charCodeAt(0));
}

export function reportPage({ title = 'SAT Score Report', date = 'March 8, 2025', total = 1190, reading = 640, math = 550, bands = [5, 6, 5, 7, 3, 4, 2, 5], draw = {}, written = false, readingLabel = 'Reading and Writing' } = {}) {
  const parts = [text(40, 750, title, 18), text(40, 725, 'Name: Sample Student'), text(300, 725, `Test date: ${date}`),
    text(40, 690, 'Your Total Score', 13), text(40, 662, `${total ?? ''}`, 24), text(110, 662, '400–1600', 9), text(40, 646, '74th percentile', 9),
    text(230, 690, readingLabel, readingLabel.length > 20 ? 9 : 13), text(230, 662, `${reading ?? ''}`, 24), text(290, 662, '200–800', 9),
    text(430, 690, 'Math', 13), text(430, 662, `${math ?? ''}`, 24), text(490, 662, '200–800', 9), text(40, 600, 'Knowledge and Skills', 14)];
  DOMAINS.forEach((domain, index) => {
    const x = index < 4 ? 40 : 330, y = 560 - (index % 4) * 70, band = bands?.[index];
    if (band === undefined) return;
    parts.push(text(x, y, domain.name.replace('Problem Solving', 'Problem-Solving')), text(x, y - 13, `(${Math.round(domain.weight * 100)}% of section, ${domain.usual.join('–')} questions)`, 8));
    if (written) { if (band) parts.push(text(x, y - 28, written[domain.name] ?? '', 9)); }
    else if (band !== null) parts.push(bar(x, y - 32, band, draw[domain.name] ?? draw.all));
  });
  return parts.join('\n');
}
