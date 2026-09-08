# Step 02 — Nhìn tận mắt handshake và frame

## Chạy

Cần **2 terminal**.

```bash
cd websocket/practice/step-02-handshake-va-frame
npm install        # lần đầu

# terminal 1
node server.js

# terminal 2
node raw-client.js
```

## Vì sao client viết tay bằng `net` chứ không dùng `ws`?

Vì thư viện giấu hết phần đáng học. Ở đây client tự:

1. gõ HTTP request `Upgrade: websocket` bằng tay
2. đọc `101 Switching Protocols` thô
3. **tự tính lại** `Sec-WebSocket-Accept` bằng `sha1(key + MAGIC)` để kiểm chứng
4. giải mã từng bit của frame server gửi xuống
5. tự đóng gói frame có **mask** gửi ngược lên
6. gửi `CLOSE` frame với code 1000, và nhận CLOSE đáp lại

`server.js` thì ngược lại — dùng thư viện `ws` bình thường, đúng như production.
Nó ở đây chỉ để làm đối tượng cho ta soi.

## Cần rút ra được

| Thứ | Ghi nhớ |
|---|---|
| `101 Switching Protocols` | status code duy nhất báo "đổi protocol". Sau nó, HTTP biến mất khỏi connection. |
| `Sec-WebSocket-Accept` | `base64(sha1(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"))`. **Không phải bảo mật** — chỉ chứng minh phía kia hiểu WebSocket, không phải proxy trả bừa. |
| Header frame | **2 byte** khi payload < 126. So với ~183 byte header của một HTTP response. |
| opcode | `0x1` TEXT · `0x2` BINARY · `0x8` CLOSE · `0x9` PING · `0xA` PONG |
| MASK | client→server **bắt buộc**, server→client **cấm**. Chống cache-poisoning ở proxy đời cũ. |
| close code | `1000` normal · `1001` going away · **`1006` abnormal — không ai gửi được, browser tự sinh khi mất mạng đột ngột** |

## Bài tập — làm hỏng nó rồi quan sát

| # | Sửa gì | Câu hỏi |
|---|---|---|
| 1 | Trong `raw-client.js` xoá dòng `Sec-WebSocket-Key` | Server trả về gì? Còn `101` không? Header đó bắt buộc ở tầng nào? |
| 2 | Trong `sendMaskedText()` đổi `0b10000000 \| text.length` thành `text.length` | Server phản ứng thế nào? Close code là bao nhiêu? Mask là tuỳ chọn hay bắt buộc? |
| 3 | Trong `server.js` đổi thành `ws.send('x'.repeat(200))` | Header còn 2 byte không? Giá trị 7 bit length là bao nhiêu, **và vì sao lại là số đó**? |
