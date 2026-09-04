// Static server cho phần frontend - CHẠY RIÊNG, cổng RIÊNG với API.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const PORT = Number(process.argv[2] ?? 3000);
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8' };

createServer(async (req, res) => {
  const p = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  try {
    const body = await readFile(join('web', p));
    res.writeHead(200, { 'Content-Type': MIME[extname(p)] ?? 'text/plain', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('404');
  }
  console.log(`[web] ${req.method} ${p}`);
}).listen(PORT, () => console.log(`  [web] Frontend chạy tại http://localhost:${PORT}`));
