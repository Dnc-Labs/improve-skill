// Backend API - mô phỏng một Spring Boot service của bạn, nhưng viết bằng Node cho gọn.
//   node api/server.mjs <port> <ten-instance>
import { createServer } from 'node:http';

const PORT = Number(process.argv[2] ?? 8080);
const NAME = process.argv[3] ?? 'api-1';

const products = [
  { id: 1, name: 'Bàn phím cơ',     price: 1890000 },
  { id: 2, name: 'Chuột không dây', price: 450000  },
  { id: 3, name: 'Tai nghe',        price: 1200000 },
];

createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  // Đọc lại mã định danh do nginx gắn vào -> log 2 bên khớp nhau
  const rid = req.headers['x-request-id'] ?? '(khong co)';
  console.log(`[${NAME}] ${req.method} ${url.pathname}  rid=${rid}`);

  // CHÚ Ý: KHÔNG hề set header Access-Control-Allow-Origin.
  // Đây là mặc định của mọi backend - và là nguồn gốc của lỗi bạn sắp gặp.
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Served-By', NAME);   // để lát nữa biết request rơi vào instance nào

  if (url.pathname === '/api/products') {
    return res.end(JSON.stringify({ servedBy: NAME, products }));
  }
  if (url.pathname === '/api/health') {
    return res.end(JSON.stringify({ status: 'UP', instance: NAME }));
  }
  if (url.pathname === '/api/slow') {          // giả lập endpoint nặng
    return setTimeout(() => res.end(JSON.stringify({ servedBy: NAME, ms: 3000 })), 3000);
  }
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not Found', path: url.pathname }));
}).listen(PORT, () => console.log(`  [${NAME}] API chạy tại http://localhost:${PORT}`));
