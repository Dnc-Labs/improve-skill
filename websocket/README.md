# WebSocket — từ số 0 tới đẩy notification realtime trong production

**Bắt đầu:** 2026-09-08 · **Trạng thái:** 🔵 Đang học · **Giả định:** học viên chưa từng dùng WebSocket

> Mục tiêu học viên tự đặt: *"sau buổi học hiểu nó là gì và có thể áp dụng vào công việc"*.
> Use case thật: **notification / realtime update** (server chủ động đẩy xuống client).
> Stack thực hành: **Spring Boot + React**.

---

## Cách học (giao kèo)

1. **Không nhảy cóc.** Bài sau chỉ bắt đầu khi bài trước đã làm bài tập và chấm xong.
2. **Bắt đầu từ vấn đề**, không từ cú pháp. Dựng cái hỏng trước, mới học công cụ.
3. **Đo số thật.** Không nói "nhẹ hơn" — nói "1.2 MB/giờ → 8 KB/giờ".
4. **Mỗi khái niệm có phần "khi nào ĐỪNG dùng".**
5. Mentor hỏi ngược, học viên trả lời, mentor chấm.
6. Kết buổi → `docs/session-<ngày>.md` ghi nguyên văn.

---

## Giáo trình

### BUỔI 1 — Nền tảng (WebSocket thực sự là cái gì)

| Bài | Tên | Lý thuyết | Thực hành | Xong |
|-----|-----|-----------|-----------|------|
| 1.1 | **Vì sao HTTP không đẩy được** — polling, long polling, SSE, WebSocket | [theory/01-vi-sao-can-websocket.md](theory/01-vi-sao-can-websocket.md) | [practice/step-01-polling-vs-websocket/](practice/step-01-polling-vs-websocket/) | ✅ 1/3 |
| 1.2 | **Handshake & frame** — HTTP Upgrade 101, opcode, ping/pong, close code | [theory/02-handshake-va-frame.md](theory/02-handshake-va-frame.md) | [practice/step-02-handshake-va-frame/](practice/step-02-handshake-va-frame/) | ✅ khởi động 2.5/3, 3 TN đạt |
| 1.3 | **Server đầu tiên** — Spring Boot raw `WebSocketHandler` + client React | (giảng trong buổi — xem bản ghi) | [practice/step-03-spring-boot-raw/](practice/step-03-spring-boot-raw/) | ✅ 5 step; Step 4 code cuối chạy stress sạch; còn mở H1/H2 khi Stop |
| 1.4 | **STOMP vs raw** — sub-protocol để làm gì, khi nào là thừa | (giảng trong buổi — xem bản ghi) | [practice/step-03-spring-boot-raw/](practice/step-03-spring-boot-raw/) (`StompConfig`, `stomp-raw.js`, `hb.js`, `sj.mjs`) | ✅ 5 step; interceptor, heartbeat, stompjs + backoff |
| 1.5 | **Notification thật** — auth, map user ↔ session, đẩy đúng người | — | — | ⬜ |
| 1.6 | **Production** — reconnect/backoff, heartbeat, nginx proxy, scale nhiều instance | — | — | ⬜ |

**Bản ghi buổi học:**
- 📄 [docs/session-2026-09-08.md](docs/session-2026-09-08.md) — bài 1.1 + lý thuyết bài 1.2, nguyên văn, kèm phụ lục số liệu đo được
- 📄 [docs/session-2026-12-08.md](docs/session-2026-12-08.md) — ôn tập, 3 thí nghiệm bài 1.2, đọc/dựng frame bằng tay, nguyên văn
- 📄 [docs/session-2026-12-11.md](docs/session-2026-12-11.md) — bài 1.3 (09–11/12): Spring raw handler, Origin/CSWSH, frame không mask, broadcast + `TEXT_PARTIAL_WRITING`, 4 cách kết nối chết, nguyên văn, kèm phụ lục số liệu
- 📄 [docs/session-2026-12-21.md](docs/session-2026-12-21.md) — bài 1.4 (11–21/12): frame STOMP trên dây, `/topic` đi vòng controller, interceptor `clientInboundChannel`, heartbeat, `@stomp/stompjs` + reconnect loop + backoff/jitter, khi nào đừng dùng STOMP, nguyên văn, kèm phụ lục số liệu

---

## Môi trường (kiểm tra 2026-09-08)

| | |
|---|---|
| Java | 21.0.11 LTS |
| Maven | 3.9.16 |
| Node | v24.12.0 |
| npm | 11.6.2 |
| Nền | Windows 11 |

## Liên kết
- [Nginx](../nginx/) — bài 1.6 cần `proxy_set_header Upgrade` mới proxy được WebSocket
- [Docker](../docker/) — scale nhiều instance ở bài 1.6 dựng bằng `docker compose`
