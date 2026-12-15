// Tiny static server for playing the game locally (Node 22, stdlib
// only): `node serve.ts`, then open http://localhost:8080.
// Screenshots are deterministic: ?shot=title|play|hint|won renders a
// fixed state at exactly 1280x720 (see shots.json).

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(fileURLToPath(new URL('.', import.meta.url)), 'game');
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const rel = normalize(url.pathname === '/' ? 'index.html' : url.pathname)
    .replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(root, rel));
    res.writeHead(200, {
      'content-type': types[extname(rel)] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});

const port = Number(process.env.PORT ?? 8080);
server.listen(port, () => {
  console.log('The Clockmaker\'s Second Look at http://localhost:' + port);
});
