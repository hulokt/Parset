// Turns a PDF into plain text pieces and filled boxes. Nothing in the file is run, and nothing leaves the browser.
export const LIMITS = { bytes: 10 * 1024 * 1024, pages: 12, seconds: 20, operations: 60_000 };
const fail = code => Object.assign(new Error(code), { code });
const times = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const point = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

export function checkFile(bytes) {
  if (!bytes?.length) throw fail('empty');
  if (bytes.length > LIMITS.bytes) throw fail('too_large');
  // The signature decides, not the name or the type the browser reports.
  if (!String.fromCharCode(...bytes.subarray(0, 1024)).includes('%PDF-')) throw fail('not_pdf');
}

/** One box for each part of a path, in page coordinates. */
function pathBoxes(data, matrix) {
  const boxes = [];
  let box = null;
  const add = (x, y) => { const [px, py] = point(matrix, x, y); box ??= [Infinity, Infinity, -Infinity, -Infinity]; box = [Math.min(box[0], px), Math.min(box[1], py), Math.max(box[2], px), Math.max(box[3], py)]; };
  const close = () => { if (box) boxes.push(box); box = null; };
  for (let index = 0; index < data.length;) {
    const operation = data[index++];
    if (operation === 0) { close(); add(data[index++], data[index++]); }
    else if (operation === 1) add(data[index++], data[index++]);
    else if (operation === 2) for (let pair = 0; pair < 3; pair++) add(data[index++], data[index++]);
    else if (operation === 3) for (let pair = 0; pair < 2; pair++) add(data[index++], data[index++]);
    else if (operation !== 4) return [];
  }
  close();
  return boxes;
}

const hex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null;

function filledBoxes({ fnArray, argsArray }, OPS, start) {
  const boxes = [], stack = [], fills = new Set([OPS.fill, OPS.eoFill, OPS.fillStroke, OPS.eoFillStroke, OPS.closeFillStroke, OPS.closeEOFillStroke]);
  let state = { matrix: start, color: '#000000' };
  for (let index = 0; index < Math.min(fnArray.length, LIMITS.operations); index++) {
    const name = fnArray[index], args = argsArray[index];
    if (name === OPS.save) stack.push({ ...state });
    else if (name === OPS.restore) state = stack.pop() ?? state;
    else if (name === OPS.transform) state = { ...state, matrix: times(state.matrix, args) };
    else if (name === OPS.paintFormXObjectBegin) { stack.push({ ...state }); if (args?.[0]) state = { ...state, matrix: times(state.matrix, args[0]) }; }
    else if (name === OPS.paintFormXObjectEnd) state = stack.pop() ?? state;
    else if (name === OPS.setFillRGBColor) state = { ...state, color: hex(args[0]) };
    else if (name === OPS.setFillColorN || name === OPS.setFillTransparent) state = { ...state, color: null };
    else if (name === OPS.constructPath && fills.has(args[0]) && state.color) {
      const data = args[1]?.[0];
      if (data?.length) for (const [left, top, right, bottom] of pathBoxes(data, state.matrix)) boxes.push({ x: left, y: top, width: right - left, height: bottom - top, color: state.color });
    }
    if (boxes.length > 5000) break;
  }
  return boxes;
}

/**
 * Opens the file with the given pdf.js build.
 * @returns {{pages: Array, document: object}} the document stays open so the student can look at a page while confirming
 */
export async function extractPages(bytes, pdfjs, { seconds = LIMITS.seconds } = {}) {
  checkFile(bytes);
  // pdf.js takes ownership of the buffer, so it gets a copy.
  const task = pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, enableXfa: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false, verbosity: 0, maxImageSize: 16_000_000 });
  let timer;
  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(fail('timeout')), seconds * 1000); });
  const work = (async () => {
    let document;
    try { document = await task.promise; } catch (error) { throw fail(error?.name === 'PasswordException' ? 'password' : 'damaged'); }
    if (document.numPages > LIMITS.pages) throw fail('too_many_pages');
    const pages = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const [content, operations] = [await page.getTextContent(), await page.getOperatorList()];
      // Follow the direction of the text, so a page saved sideways reads the same as an upright one.
      const turns = [0, 0, 0, 0];
      for (const item of content.items) if (item.str?.trim()) turns[(Math.round(Math.atan2(item.transform[1], item.transform[0]) / (Math.PI / 2)) + 4) % 4] += item.str.length;
      const view = page.getViewport({ scale: 1, rotation: turns.indexOf(Math.max(...turns)) * 90 });
      pages.push({ number, width: view.width, height: view.height,
        texts: content.items.filter(item => item.str).map(item => {
          const [x, y] = point(view.transform, item.transform[4], item.transform[5]);
          return { text: item.str.slice(0, 400), x, y, width: item.width, height: item.height || Math.hypot(item.transform[2], item.transform[3]) || 10 };
        }),
        boxes: filledBoxes(operations, pdfjs.OPS, view.transform) });
      page.cleanup();
    }
    return { pages, document };
  })();
  try { return await Promise.race([work, timeout]); }
  catch (error) { void task.destroy?.(); work.catch(() => {}); throw error.code ? error : fail('damaged'); }
  finally { clearTimeout(timer); }
}
