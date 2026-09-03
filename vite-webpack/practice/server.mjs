// Static server tối giản, không dùng thư viện ngoài.
//   node server.mjs <thu-muc> [--delay=ms]
// --delay mô phỏng độ trễ mạng thật (localhost nhanh tới mức che mất vấn đề).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root  = process.argv[2] ?? '.';
const delay = Number((process.argv.find(a => a.startsWith('--delay=')) ?? '=0').split('=')[1]);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'text/javascript; charset=utf-8',
  '.mjs':  'text/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg':  'image/svg+xml',
};

createServer(async (req, res) => {
  if (delay) await new Promise(r => setTimeout(r, delay));
  const urlPath = decodeURIComponent(req.url.split('?')[0]);
  const file = join(root, normalize(urlPath === '/' ? '/index.html' : urlPath));
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',   // luôn tải mới, để thấy đúng số request
    });
    res.end(body);
    console.log('200', urlPath);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 ' + urlPath);
    console.log('404', urlPath);
  }
}).listen(5000, () => {
  console.log(`\n  Đang phục vụ "${root}"  ->  http://localhost:5000`);
  console.log(`  Độ trễ giả lập mỗi request: ${delay}ms\n`);
});
