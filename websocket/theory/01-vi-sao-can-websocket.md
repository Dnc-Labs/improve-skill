# Bài 1.1 — Vì sao HTTP không đẩy được dữ liệu, và 4 cách người ta chữa

## 1. Vấn đề gốc: HTTP là một chiều về mặt "ai được mở miệng trước"

HTTP là **request–response**. Luôn luôn: client hỏi → server trả lời → xong.
Không có cơ chế nào để server nói trước.

Ba lý do kỹ thuật khiến server *không thể* tự gọi xuống browser:

1. **Connection đã đóng.** Xong một response là socket đóng (hoặc idle trong keep-alive
   pool, nhưng vẫn ở trạng thái "chờ request tiếp", không phải "chờ được đẩy").
2. **Client không có địa chỉ.** Browser ngồi sau NAT / firewall / CGNAT. Server chỉ biết
   IP:port của phiên vừa rồi, hết phiên là hết. Không có "IP của user A" để gọi tới.
3. **Browser không phải server.** Nó không mở port nghe, không có endpoint để ai gọi vào.

> Đây là điểm mấu chốt: WebSocket **không** làm cho server "gọi được tới client".
> Nó làm cho **connection do client mở ra không bị đóng**, và cho phép nói **hai chiều**
> trên chính connection đó. Client vẫn là bên gõ cửa trước — chỉ là cửa không đóng lại nữa.

## 2. Bốn cách chữa, theo thứ tự lịch sử

| Cách | Cơ chế | Độ trễ | Chi phí | Hai chiều |
|------|--------|--------|---------|-----------|
| **Short polling** | `setInterval` gọi `GET /api/notifications` mỗi N giây | trung bình N/2 | rất tốn: request rỗng liên tục, mỗi request kèm nguyên bộ header + cookie + JWT | có, nhưng mỗi chiều là 1 request riêng |
| **Long polling** | Client gọi, server **giữ request lại** tới khi có dữ liệu mới hoặc timeout, trả về, client gọi lại ngay | gần realtime | đỡ hơn polling, nhưng mỗi lần đẩy = 1 vòng request/response mới + server phải giữ thread/connection | không |
| **SSE** (Server-Sent Events) | 1 HTTP response **không bao giờ kết thúc**, server ghi dần từng dòng `data: ...`. Browser có `EventSource`, tự reconnect | realtime | rẻ: 1 connection, 1 bộ header duy nhất | **KHÔNG** — chỉ server → client |
| **WebSocket** | Bắt tay bằng HTTP (`Upgrade: websocket` → `101`), sau đó **bỏ HTTP luôn**, dùng TCP với frame protocol riêng | realtime | rẻ nhất: header ~2–14 byte / message | **CÓ** — hai chiều, full-duplex |

## 3. Con số đo được (`practice/step-01-polling-vs-websocket`)

Cùng kịch bản: 50 user, chạy 30s, server sinh 1 notification mỗi 10s.

| | Short polling (3s) | WebSocket |
|---|---|---|
| TCP connection | 50 | 50 |
| HTTP request | **450** | **0** |
| Tổng byte trên dây | **127,700** | **21,400** |
| Ngoại suy / user / giờ | **299.3 KB** | **50.2 KB** |
| Notification nhận được | 100 | 100 |
| Độ trễ trung bình | **1,556 ms** | **6 ms** |
| Độ trễ tệ nhất | 2,048 ms | 8 ms |

**Đọc số này thế nào:**

- 450 request để giao 100 notification → **78% request là rỗng**, không mang gì cả.
  Với polling, 100% chi phí là *cố định theo thời gian*, không theo lượng dữ liệu thật.
- 299 KB vs 50 KB / user / giờ → gấp **6 lần**. Và đây mới là benchmark tối giản:
  request thật có `Cookie`, `Authorization: Bearer <JWT>`, `User-Agent`... dễ 800–1500 byte
  **mỗi request**. Ở 10.000 user online thì khoảng cách thành hàng chục lần.
- 1,556 ms ≈ đúng một nửa chu kỳ poll (3s / 2). Đây là **toán học, không phải hiệu năng**:
  polling mỗi N giây thì độ trễ trung bình luôn là N/2. Muốn nhanh hơn → giảm N → tốn tuyến tính.
  **Đây là cái trần mà không có server mạnh nào phá được.**
- Con số bị giấu trong benchmark: mỗi request rỗng vẫn đi qua **toàn bộ filter chain**
  (Spring Security, decode JWT, mở DB connection, query, đóng). 450 lần chạm database
  để trả về `[]`.

## 4. Khi nào ĐỪNG dùng WebSocket

- **Dữ liệu chỉ đi một chiều xuống client** → dùng **SSE**. Nhẹ hơn về hạ tầng: nó vẫn là
  HTTP nên đi qua mọi proxy/CDN/load balancer không cần cấu hình gì thêm, tự reconnect sẵn.
  WebSocket ở đây là mua thêm độ phức tạp không dùng tới.
- **Cập nhật thưa** (vài phút một lần, ví dụ báo có version mới) → polling là đủ và đơn giản hơn nhiều.
- **Client không cần biết ngay** (report, tổng hợp cuối ngày) → đừng realtime hoá.
- **Chạy sau hạ tầng không kiểm soát được** (một số corporate proxy chặn `Upgrade`) → cần fallback.
- **Request/response có tính giao dịch** (tạo đơn, thanh toán) → cứ dùng REST. WebSocket
  không có status code, không có retry/idempotency semantics sẵn — bạn phải tự dựng lại hết.
