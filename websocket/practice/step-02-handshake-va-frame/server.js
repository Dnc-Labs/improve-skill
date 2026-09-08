/**
 * Bài 1.2 — Một WebSocket server bình thường (dùng thư viện ws).
 * Việc của nó chỉ là có mặt để ta soi. Chạy trước, rồi mở terminal khác chạy raw-client.js
 */
const { WebSocketServer } = require('ws');

const wss = new WebSocketServer({ port: 8098 });
console.log('WebSocket server đang nghe ws://127.0.0.1:8098\n');

wss.on('connection', (ws, req) => {
  console.log('→ có client kết nối. Header client gửi lên:');
  for (const [k, v] of Object.entries(req.headers)) console.log(`     ${k}: ${v}`);
  console.log();

  ws.send('xin chao tu server');

  ws.on('message', data => console.log(`→ server nhận được: "${data}"`));
  ws.on('close', (code, reason) =>
    console.log(`→ client đóng. code=${code} reason="${reason}"`)
  );
});
