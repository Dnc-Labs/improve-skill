/**
 * Bài 1.2 — WebSocket client viết TAY bằng TCP socket thuần.
 *
 * KHÔNG dùng thư viện ws ở phía client. Mục đích: nhìn thấy tận mắt
 *   1. handshake vẫn là HTTP thật -> 101 Switching Protocols
 *   2. Sec-WebSocket-Accept được tính ra sao (và tự tính lại để kiểm chứng)
 *   3. sau 101 thì KHÔNG còn HTTP nữa -> từng byte của frame
 *
 * Chạy:  node server.js        (terminal 1)
 *        node raw-client.js    (terminal 2)
 */
const net = require('net');
const crypto = require('crypto');

const MAGIC = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'; // hằng số trong RFC 6455
const key = crypto.randomBytes(16).toString('base64');

const line = (t) => console.log('\n' + '═'.repeat(64) + `\n  ${t}\n` + '═'.repeat(64));

const socket = net.connect(8080, '127.0.0.1', () => {
  line('BƯỚC 1 — Client gửi lên một HTTP request BÌNH THƯỜNG');
  const request =
    `GET /ws HTTP/1.1\r\n` +
    `Host: 127.0.0.1:8080\r\n` +
    `Upgrade: websocket\r\n` +
    `Connection: Upgrade\r\n` +
    `Sec-WebSocket-Key: ${key}\r\n` +
    `Sec-WebSocket-Version: 13\r\n` +
    `Origin: http://localhost:5173\r\n` +
    `\r\n`;
  process.stdout.write(request);
  console.log(`(${Buffer.byteLength(request)} byte — đây vẫn là HTTP/1.1 nguyên bản)`);
  socket.write(request);
});

let handshakeDone = false;
let buffer = Buffer.alloc(0);

socket.on('data', chunk => {
  buffer = Buffer.concat([buffer, chunk]);

  if (!handshakeDone) {
    const end = buffer.indexOf('\r\n\r\n');
    if (end === -1) return;
    const head = buffer.subarray(0, end).toString();
    buffer = buffer.subarray(end + 4);
    handshakeDone = true;

    line('BƯỚC 2 — Server trả lời 101, KHÔNG phải 200');
    console.log(head);

    const accept = /sec-websocket-accept:\s*(.+)/i.exec(head)[1].trim();
    const expected = crypto.createHash('sha1').update(key + MAGIC).digest('base64');
    line('BƯỚC 3 — Kiểm chứng Sec-WebSocket-Accept (tự tính lại)');
    console.log(`  Sec-WebSocket-Key client gửi : ${key}`);
    console.log(`  + hằng số MAGIC của RFC 6455 : ${MAGIC}`);
    console.log(`  -> sha1 -> base64            : ${expected}`);
    console.log(`  Server trả về                : ${accept}`);
    console.log(`  KHỚP?                        : ${accept === expected ? 'CÓ ✓' : 'KHÔNG ✗'}`);
    console.log(`\n  Đây KHÔNG phải bảo mật (ai cũng tính được). Nó chỉ chứng minh phía kia`);
    console.log(`  thực sự hiểu WebSocket, chứ không phải một cache/proxy trả bừa 101.`);
    console.log(`\n  >>> TỪ ĐÂY TRỞ ĐI KHÔNG CÒN MỘT BYTE HTTP NÀO NỮA <<<`);
  }

  while (buffer.length >= 2) {
    const consumed = decodeFrame(buffer);
    if (!consumed) break;
    buffer = buffer.subarray(consumed);
  }
});

function decodeFrame(buf) {
  const b0 = buf[0], b1 = buf[1];
  const fin = (b0 & 0b10000000) >> 7;
  const opcode = b0 & 0b00001111;
  const masked = (b1 & 0b10000000) >> 7;
  let len = b1 & 0b01111111;
  let offset = 2;

  if (len === 126) { len = buf.readUInt16BE(2); offset = 4; }
  else if (len === 127) { len = Number(buf.readBigUInt64BE(2)); offset = 10; }
  if (masked) offset += 4;
  if (buf.length < offset + len) return 0;

  const payload = buf.subarray(offset, offset + len);
  const names = { 0: 'continuation', 1: 'TEXT', 2: 'BINARY', 8: 'CLOSE', 9: 'PING', 10: 'PONG' };

  line(opcode === 8
    ? `BƯỚC 7 — Server trả lời CLOSE (close handshake là HAI chiều)`
    : `BƯỚC 4 — Mổ frame server gửi xuống (${offset + len} byte trên dây)`);
  console.log(`  Hex   : ${buf.subarray(0, offset + len).toString('hex').match(/../g).join(' ')}`);
  console.log(`  Byte 0: ${b0.toString(2).padStart(8, '0')}`);
  console.log(`          ${'└'} FIN=${fin} (1 = frame cuối, message đã trọn vẹn)`);
  console.log(`            RSV=${(b0 & 0b01110000) >> 4} (dành cho extension, vd nén permessage-deflate)`);
  console.log(`            opcode=${opcode} -> ${names[opcode]}`);
  console.log(`  Byte 1: ${b1.toString(2).padStart(8, '0')}`);
  console.log(`          ${'└'} MASK=${masked} (server->client KHÔNG mask; client->server BẮT BUỘC mask)`);
  console.log(`            payload length=${len}`);
  if (opcode === 8) {
    console.log(`  => close code server đáp lại: ${payload.readUInt16BE(0)}`);
    console.log(`     Bên nào cũng phải đáp CLOSE thì kết nối mới coi là đóng sạch.`);
  } else {
    console.log(`  => Tổng header: ${offset} byte. Payload: ${len} byte. Nội dung: "${payload}"`);
    console.log(`\n  So sánh: một HTTP response rỗng ở bài 1.1 tốn ~183 byte header.`);
    console.log(`  Frame này chỉ tốn ${offset} byte header. Đó là toàn bộ bí mật của WebSocket.`);
  }

  if (opcode === 1) setTimeout(sendMaskedText, 300);
  return offset + len;
}

function sendMaskedText() {
  const text = Buffer.from('toi la client viet tay');
  const mask = crypto.randomBytes(4);
  const masked = Buffer.from(text);
  for (let i = 0; i < masked.length; i++) masked[i] ^= mask[i % 4];

  const frame = Buffer.concat([
    Buffer.from([0b10000001, 0b00000000 | text.length]), // FIN=1 opcode=1 TEXT, MASK=1
    Buffer.from(text),
  ]);

  line('BƯỚC 5 — Client tự đóng gói frame gửi ngược lên (phải MASK)');
  console.log(`  Payload gốc : "${text}"`);
  console.log(`  Masking key : ${mask.toString('hex')}`);
  console.log(`  Sau khi XOR : ${masked.toString('hex')}`);
  console.log(`  Frame đầy đủ: ${frame.toString('hex').match(/../g).join(' ')}`);
  console.log(`\n  Vì sao client BẮT BUỘC mask? Chống cache-poisoning: nếu payload là`);
  console.log(`  plaintext, kẻ tấn công có thể nhét chuỗi trông y hệt một HTTP request`);
  console.log(`  vào frame, khiến proxy cũ ở giữa tưởng là request thật và cache nhầm.`);
  console.log(`  Mask ngẫu nhiên mỗi frame -> không dựng được payload có kiểm soát.`);
  socket.write(frame);

  setTimeout(() => {
    const closeFrame = Buffer.concat([
      Buffer.from([0b10001000, 0b10000010]), // FIN=1 opcode=8 CLOSE, MASK=1, len=2
      Buffer.alloc(4),                        // masking key = 0 cho dễ đọc
      Buffer.from([0x03, 0xe8]),              // 1000 = Normal Closure
    ]);
    line('BƯỚC 6 — Đóng kết nối tử tế bằng CLOSE frame (opcode 8)');
    console.log(`  Frame : ${closeFrame.toString('hex').match(/../g).join(' ')}`);
    console.log(`  code  : 1000 = Normal Closure`);
    console.log(`  (1001 going away · 1006 abnormal — KHÔNG bao giờ gửi được, nó là`);
    console.log(`   code browser tự sinh khi mất mạng đột ngột. Nhớ 1006, bài 1.6 gặp lại.)`);
    socket.end(closeFrame);
  }, 300);
}

socket.on('close', () => console.log('\nTCP socket đã đóng. Hết.\n'));
