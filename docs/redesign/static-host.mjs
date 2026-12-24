// Serves a finished build the way GitHub Pages does: folders with index.html, 404.html for the rest, gzip, ten-minute caching.
//   node docs/redesign/static-host.mjs [folder] [port]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8' };
export function host(folder = 'dist', port = 0) {
  const root = resolve(folder), packed = new Map();
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://local'), wanted = join(root, decodeURIComponent(url.pathname));
    if (wanted !== root && !wanted.startsWith(root + sep)) { response.writeHead(400).end(); return; }
    let file = wanted, status = 200;
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!url.pathname.endsWith('/')) { response.writeHead(301, { location: `${url.pathname}/${url.search}` }).end(); return; }
      file = join(file, 'index.html');
    }
    if (!existsSync(file)) { file = join(root, '404.html'); status = 404; }
    const type = TYPES[extname(file)] ?? 'application/octet-stream', headers = { 'content-type': type, 'cache-control': 'max-age=600' };
    if (/text|javascript|json|xml/.test(type) && /gzip/.test(request.headers['accept-encoding'] ?? '')) {
      if (!packed.has(file)) packed.set(file, gzipSync(readFileSync(file)));
      const body = packed.get(file); response.writeHead(status, { ...headers, 'content-encoding': 'gzip', 'content-length': body.length }).end(body); return;
    }
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range ?? ''), size = statSync(file).size;
    if (range && status === 200) { const from = Number(range[1]), to = Math.min(Number(range[2] || size - 1), size - 1); response.writeHead(206, { ...headers, 'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${to}/${size}`, 'content-length': to - from + 1 }); createReadStream(file, { start: from, end: to }).pipe(response); return; }
    response.writeHead(status, { ...headers, 'content-length': statSync(file).size }); createReadStream(file).pipe(response);
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(end => { server.closeAllConnections(); server.close(end); }) })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log((await host(process.argv[2], Number(process.argv[3]) || 4180)).url);
