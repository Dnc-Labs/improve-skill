# Bài 1.2 — Handshake và Frame: WebSocket thực sự chạy thế nào

## 1. WebSocket bắt đầu bằng một HTTP request bình thường

Đây là điểm thiết kế thông minh nhất của RFC 6455: **không phát minh protocol mới từ port 0**,
mà bám vào HTTP để đi lọt qua firewall/proxy có sẵn của cả thế giới.

Client gửi:

```http
GET / HTTP/1.1
Host: 127.0.0.1:8098
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Key: 7aY8yAYmJImV5XtGUi646w==
Sec-WebSocket-Version: 13
```

Server đáp:

```http
HTTP/1.1 101 Switching Protocols
Upgrade: websocket
Connection: Upgrade
Sec-WebSocket-Accept: R7v6DPsLDYggauFwHS0v+O9zPxE=
```

`101` là status code có ý nghĩa: *"đồng ý, từ giây này connection không còn là HTTP nữa"*.
Cùng một socket TCP, nhưng ngôn ngữ nói trên nó đã đổi.

> **Hệ quả thực tế:** WebSocket dùng chung port 80/443 với web. `ws://` ↔ http, `wss://` ↔ https.
> **Luôn dùng `wss://` trên production** — không chỉ vì mã hoá, mà vì proxy trung gian
> không bóc được nội dung TLS nên không phá được `Upgrade`.

## 2. `Sec-WebSocket-Accept` — không phải bảo mật

```
Accept = base64( sha1( Sec-WebSocket-Key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11" ) )
```

Chuỗi GUID kia là **hằng số công khai in thẳng trong RFC**. Ai cũng tính được.
Vậy nó để làm gì?

**Để chứng minh phía bên kia thật sự là WebSocket server**, chứ không phải một
proxy/cache cũ vô tình trả về 101 từ bộ nhớ đệm. Nó chống *nhầm lẫn hạ tầng*, không chống *kẻ tấn công*.

Auth thật sự **không** nằm ở đây — xem bài 1.5.

## 3. Sau `101`: frame, không còn header

Một message được bọc trong **frame**. Header frame nhỏ nhất là **2 byte**:

```
 Byte 0:  1 0 0 0   0 0 0 1
          │ └─┬─┘   └──┬──┘
          │   RSV     opcode = 1 (TEXT)
          FIN = 1 (đây là frame cuối của message)

 Byte 1:  0 0 0 1   0 0 1 0
          │ └──────┬──────┘
          │    payload length = 18
          MASK = 0
```

### opcode

| opcode | Ý nghĩa |
|---|---|
| `0x0` | continuation — message bị chẻ nhiều frame |
| `0x1` | **TEXT** (payload là UTF-8) |
| `0x2` | **BINARY** |
| `0x8` | **CLOSE** |
| `0x9` | **PING** |
| `0xA` | **PONG** |

`PING`/`PONG` là **control frame do protocol lo**, không phải message của app.
Đây là cơ chế phát hiện kết nối chết — bài 1.6.

### payload length — vì sao header co giãn 2–14 byte

| Giá trị 7 bit | Ý nghĩa |
|---|---|
| 0–125 | chính là độ dài → header **2 byte** |
| 126 | đọc thêm 2 byte tiếp theo → header **4 byte** |
| 127 | đọc thêm 8 byte tiếp theo → header **10 byte** |

Cộng thêm 4 byte masking key nếu là frame từ client → tối đa 14 byte.

**So sánh với bài 1.1:** một HTTP response rỗng tốn ~183 byte header.
Một WebSocket frame chở 18 byte text tốn **2 byte** header. Đó là toàn bộ chênh lệch chi phí.

## 4. MASK — vì sao client bắt buộc, server bị cấm

Client → server: **bắt buộc mask**. Server → client: **cấm mask**.

Cách mask: sinh 4 byte ngẫu nhiên, rồi `payload[i] ^= key[i % 4]`.

Đây **không phải mã hoá** (key gửi kèm ngay trong frame, ai cũng bóc được).
Nó chống **cache poisoning**: thời 2011 nhiều proxy trung gian không hiểu WebSocket.
Nếu payload là plaintext, attacker nhét vào frame một chuỗi trông y hệt
`GET /index.js HTTP/1.1\r\nHost: bank.com\r\n\r\n`, proxy cũ tưởng là request thật
và cache nhầm nội dung độc hại cho mọi user phía sau.

Mask ngẫu nhiên **mỗi frame** → attacker không dựng được byte có kiểm soát trên dây.

Server bị cấm mask vì chiều đó không có nguy cơ này, và bỏ mask thì server đỡ tốn CPU
khi broadcast cho hàng vạn client.

## 5. CLOSE — bắt tay hai chiều

Đóng kết nối tử tế = gửi frame `opcode 0x8` kèm **close code 2 byte**, và bên kia **đáp lại** CLOSE.

| Code | Ý nghĩa | Ai sinh ra |
|---|---|---|
| `1000` | Normal Closure | app chủ động |
| `1001` | Going Away — tab đóng, server shutdown | app / browser |
| `1006` | **Abnormal Closure** | **KHÔNG AI gửi được** — browser tự sinh khi TCP đứt đột ngột |
| `1011` | Internal Error | server |

**`1006` là code bạn sẽ gặp nhiều nhất trong đời thật**: mất wifi, laptop sleep,
load balancer cắt idle connection. Nó là dấu hiệu *"không hề có close handshake"*
→ chính là tín hiệu để kích hoạt reconnect. Bài 1.6.

## 6. Khi nào ĐỪNG tự viết tầng frame

Step 02 viết tay để **hiểu**, không phải để dùng. Production luôn dùng thư viện
(`ws`, Spring `WebSocketHandler`) vì còn phải xử lý: fragmentation, UTF-8 validation,
control frame xen giữa data frame, `permessage-deflate`, backpressure. Tự viết = tự chuốc bug.
