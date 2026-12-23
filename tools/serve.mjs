// node tools/serve.mjs  → http://localhost:4173, the repo root as GitHub Pages serves it
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

export function serve(port = 4173) {
  const server = createServer(async (req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    let path = join(ROOT, url);
    try {
      if (!path.startsWith(ROOT)) throw new Error('outside');
      if ((await stat(path)).isDirectory()) {
        if (!url.endsWith('/')) { res.writeHead(301, { Location: `${url}/` }); return res.end(); }
        path = join(path, 'index.html');
      }
      await stat(path);
    } catch {
      path = join(ROOT, '404.html');
      res.statusCode = 404;
    }
    res.setHeader('Content-Type', TYPES[extname(path)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-store');
    res.end(await readFile(path));
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await serve();
  console.log('http://localhost:4173');
}
