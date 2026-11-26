import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename, extname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('../dist/', import.meta.url));
const prefix = '/airstream/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
};

await stat(resolve(directory, 'index.html')).catch(() => {
  throw new Error('Build the site first with node tools/build_site.mjs');
});

export const previewServer = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith(prefix)) {
      if (url.pathname !== '/' && url.pathname !== '/airstream') throw new Error('Unknown route');
      response.writeHead(302, { Location: prefix }).end();
      return;
    }
    const path = resolve(directory, decodeURIComponent(url.pathname.slice(prefix.length)));
    const fromRoot = relative(directory, path);
    if (fromRoot === '..' || fromRoot.startsWith('..' + sep) || isAbsolute(fromRoot)) {
      throw new Error('Path outside preview');
    }
    const file = url.pathname.endsWith('/') ? resolve(path, 'index.html') : path;
    const info = await stat(file);
    if (!info.isFile() || !types[extname(file)] || basename(file).startsWith('.')) throw new Error('Unknown file');
    response.writeHead(200, {
      'Content-Type': types[extname(file)],
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
    });
    if (request.method === 'HEAD') response.end();
    else createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  previewServer.listen(4173, '127.0.0.1', () => {
    console.log('Local preview: http://127.0.0.1:4173' + prefix);
  });
}
