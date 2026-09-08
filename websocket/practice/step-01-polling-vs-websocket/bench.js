/**
 * Bài 1.1 — Đo cái giá của polling so với WebSocket.
 *
 * Kịch bản giống hệt nhau ở cả 2 chế độ:
 *   - 50 user đang mở app
 *   - server sinh 1 notification mỗi 10 giây
 *   - chạy 30 giây
 *
 * Khác nhau duy nhất: cách client biết được "có notification mới".
 *   polling   -> client hỏi lại server mỗi 3 giây
 *   websocket -> server chủ động đẩy xuống
 *
 * Chạy:  node bench.js polling
 *        node bench.js websocket
 */
const http = require('http');
const { WebSocketServer } = require('ws');
const WebSocket = require('ws');

const MODE = process.argv[2];
if (MODE !== 'polling' && MODE !== 'websocket') {
  console.error('Dùng: node bench.js polling   |   node bench.js websocket');
  process.exit(1);
}

const PORT = 8099;
const USERS = 50;
const DURATION_MS = 30_000;
const POLL_INTERVAL_MS = 3_000;
const NOTIFY_EVERY_MS = 10_000;

// ---- Bộ đếm: đếm byte THẬT trên socket TCP, cả 2 chiều ----
let bytesIn = 0, bytesOut = 0, httpRequests = 0, tcpConnections = 0;
const latencies = [];

// ---- Server ----
const notifications = [];            // { id, createdAt }
const server = http.createServer((req, res) => {
  httpRequests++;
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/notifications') {
    const since = Number(url.searchParams.get('since') || 0);
    const fresh = notifications.filter(n => n.createdAt > since);
    const body = JSON.stringify(fresh);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(body);
    return;
  }
  res.writeHead(404).end();
});

server.on('connection', socket => {
  tcpConnections++;
  socket.on('data', chunk => { bytesIn += chunk.length; });
  const origWrite = socket.write.bind(socket);
  socket.write = (chunk, ...rest) => {
    bytesOut += Buffer.byteLength(chunk);
    return origWrite(chunk, ...rest);
  };
});

const wss = new WebSocketServer({ server });
wss.on('connection', ws => { /* chỉ giữ kết nối, chờ push */ });

// Nguồn sự kiện chung cho cả 2 chế độ
setInterval(() => {
  const n = { id: notifications.length + 1, createdAt: Date.now() };
  notifications.push(n);
  if (MODE === 'websocket') {
    const payload = JSON.stringify([n]);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(payload);
    }
  }
}, NOTIFY_EVERY_MS);

// ---- Client ----
function startPollingUser() {
  // mỗi user = 1 tab browser thật -> 1 connection riêng, có keep-alive
  const agent = new http.Agent({ keepAlive: true, maxSockets: 1 });
  let since = Date.now();
  return setInterval(() => {
    const req = http.get(
      { port: PORT, path: `/api/notifications?since=${since}`, agent },
      res => {
        let buf = '';
        res.on('data', c => (buf += c));
        res.on('end', () => {
          const list = JSON.parse(buf);
          for (const n of list) {
            latencies.push(Date.now() - n.createdAt);
            since = Math.max(since, n.createdAt);
          }
        });
      }
    );
    req.on('error', () => {});
  }, POLL_INTERVAL_MS);
}

function startWebSocketUser() {
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
  ws.on('message', raw => {
    for (const n of JSON.parse(raw)) latencies.push(Date.now() - n.createdAt);
  });
  ws.on('error', () => {});
  return ws;
}

server.listen(PORT, () => {
  console.log(`\n[${MODE}] ${USERS} user · chạy ${DURATION_MS / 1000}s · notification mỗi ${NOTIFY_EVERY_MS / 1000}s`);
  if (MODE === 'polling') console.log(`         mỗi user hỏi lại server mỗi ${POLL_INTERVAL_MS / 1000}s\n`);
  else console.log(`         server chủ động đẩy xuống\n`);

  const handles = [];
  for (let i = 0; i < USERS; i++) {
    handles.push(MODE === 'polling' ? startPollingUser() : startWebSocketUser());
  }

  setTimeout(() => {
    const total = bytesIn + bytesOut;
    const avgLat = latencies.length
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : 0;
    const maxLat = latencies.length ? Math.max(...latencies) : 0;
    const perUserPerHour = (total / USERS) * (3_600_000 / DURATION_MS);

    console.log('─'.repeat(52));
    console.log(`TCP connection mở      : ${tcpConnections}`);
    console.log(`HTTP request           : ${httpRequests}`);
    console.log(`Byte client -> server  : ${bytesIn.toLocaleString()}`);
    console.log(`Byte server -> client  : ${bytesOut.toLocaleString()}`);
    console.log(`TỔNG byte trên dây     : ${total.toLocaleString()}`);
    console.log(`Ngoại suy / user / giờ : ${(perUserPerHour / 1024).toFixed(1)} KB`);
    console.log(`Notification nhận được : ${latencies.length}`);
    console.log(`Độ trễ trung bình      : ${avgLat} ms`);
    console.log(`Độ trễ tệ nhất         : ${maxLat} ms`);
    console.log('─'.repeat(52));
    process.exit(0);
  }, DURATION_MS);
});
