# Step 01 — Đo cái giá của polling

## Chạy

```bash
cd websocket/practice/step-01-polling-vs-websocket
npm install          # chỉ cần lần đầu
node bench.js polling      # 30 giây
node bench.js websocket    # 30 giây
```

## Kịch bản (giống hệt nhau ở cả 2 chế độ)

- 50 user đang mở app
- server sinh 1 notification mỗi 10 giây
- chạy 30 giây

Khác nhau **duy nhất**: cách client biết có notification mới.

## Cách đo

`bench.js` hook thẳng vào socket TCP (`server.on('connection')`) và đếm byte thật
theo cả 2 chiều — không ước lượng. WebSocket server dùng chung HTTP server nên
đi qua đúng bộ đếm đó, so sánh mới công bằng.

Độ trễ = `thời điểm client nhận` − `thời điểm server sinh notification`.

## Thử vặn các nút

| Sửa | Hỏi |
|-----|-----|
| `POLL_INTERVAL_MS` 3000 → 1000 | Byte tăng bao nhiêu lần? Độ trễ giảm bao nhiêu lần? |
| `USERS` 50 → 500 | Bên nào tăng chi phí nhanh hơn? |
| `NOTIFY_EVERY_MS` 10s → 60s | Chi phí polling có giảm không? Vì sao? |
