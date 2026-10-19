const http = require('http');
const log = (m) => console.log(`[${new Date().toISOString()}] ${m}`);

const server = http.createServer((req, res) => {
  log(`${req.method} ${req.url}`);
  if (req.url === '/health') { res.writeHead(200); return res.end('OK'); }
  res.writeHead(200, {'Content-Type':'application/json'});
  res.end(JSON.stringify({ service: 'demo', version: process.env.APP_VERSION || 'dev' }));
});

server.listen(3000, () => log('San sang o cong 3000'));

process.on('SIGTERM', () => {
  log('Nhan SIGTERM — dang dong server...');
  server.close(() => { log('Da dong. Thoat tu te.'); process.exit(0); });
});
