# Improve Skill — Sổ tay học Software Engineering

Không gian học tập theo hình thức **mentor 1-1**: mỗi khái niệm là một buổi học,
có lý thuyết, thực hành từng bước, và tài liệu ghi lại nguyên văn buổi thảo luận.

## Quy ước tổ chức

```
improve-kill/
├── README.md                  <- file này: index + quy ước
├── <ten-khai-niem>/           <- mỗi khái niệm = 1 folder riêng (kebab-case)
│   ├── README.md              <- tóm tắt: học gì, mục tiêu, checklist
│   ├── theory/                <- lý thuyết, sơ đồ, ghi chú
│   ├── practice/              <- code thực hành từng bước (step-01, step-02, ...)
│   └── docs/
│       └── session-<YYYY-MM-DD>.md   <- NGUYÊN VĂN buổi thảo luận
└── ...
```

## Nguyên tắc buổi học

1. **Hỏi trước — hiểu ngữ cảnh**: xác định level hiện tại, mục tiêu, use case thật.
2. **Lý thuyết ngắn — thực hành ngay**: mỗi khối lý thuyết đi kèm 1 bài tập chạy được.
3. **Từng bước một**: không nhảy cóc; step sau chỉ bắt đầu khi step trước đã hiểu.
4. **Sai để học**: cố tình dựng ví dụ hỏng (anti-pattern) rồi sửa, không chỉ show code đúng.
5. **Kết buổi → viết docs**: ghi lại nguyên văn cuộc trò chuyện, không thêm bớt / sửa lại.

## Học viên

| Mục | Thông tin |
|-----|-----------|
| Kinh nghiệm | 3 năm (tính tới 2026-09) |
| Mục tiêu | Lên **senior** |
| Stack backend | Java, Spring Boot, Node.js |
| Stack frontend | JavaScript, ReactJS |

**Hệ quả tới cách dạy:**
- Ví dụ thực hành viết bằng **Java/Spring Boot** hoặc **JS/Node/React** — không dùng ngôn ngữ khác.
- Bỏ qua basic syntax (CRUD, REST, ORM, hooks). Tập trung vào **trade-off**, **failure mode**, **lý do thiết kế**.
- Mỗi khái niệm luôn có phần *"khi nào ĐỪNG dùng"*.

## Ngôn ngữ

Tiếng Việt, giữ nguyên **keyword tiếng Anh** (technical term không dịch):
`dependency injection`, `race condition`, `idempotent`, `throughput`...

## Danh sách buổi học

| # | Khái niệm | Folder | Trạng thái | Ngày |
|---|-----------|--------|------------|------|
| 1 | **Vite & Webpack** — bundler thực sự là gì | [vite-webpack/](vite-webpack/) | ✅ Hoàn thành | 2026-09-03 |
| 2 | **Nginx** — reverse proxy, load balancing, triển khai | [nginx/](nginx/) | ✅ Hoàn thành | 2026-09-03 |
| 3 | **Docker** — nền tảng, đóng gói app, docker-compose | [docker/](docker/) | 🔵 Đang học — ✅ xong buổi 1 (6/6), sang buổi 2 | 2026-10-19 |
| 4 | **WebSocket** — realtime, handshake & frame, đẩy notification | [websocket/](websocket/) | 🔵 Đang học — xong bài 1.1, 1.2, 1.3; tiếp bài 1.4 | 2026-12-11 |
