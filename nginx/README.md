# Nginx — nó là gì và giải quyết vấn đề gì

**Ngày học:** 2026-09-03 → 2026-09-04 · **Trạng thái:** ✅ Hoàn thành

## Câu hỏi mở đầu (của học viên)
> "nginx là gì? tôi đã nghe qua nhưng chưa có một chút khái niệm và thông tin gì về chúng"

**Trả lời một câu:** Nginx là chương trình đứng **chặn trước** ứng dụng của bạn.
Mọi request đi qua nó trước, rồi nó mới quyết định chuyển tiếp đi đâu. → **reverse proxy**.

## Mục tiêu buổi học
- [x] Hiểu nginx **giải quyết vấn đề gì** — trước khi học cú pháp config
- [x] Hiểu đúng **CORS là luật của trình duyệt**, không phải của server
- [x] Dựng hệ thống **chưa có nginx** → gặp CORS, lộ port, single point of failure
- [x] Đặt nginx làm **reverse proxy** → `server` / `location` / `proxy_pass`
- [x] **Load balancing** → `upstream`, round-robin, failover, passive health check
- [x] **Logging & tracing** → `log_format`, log riêng từng location, `$request_id`
- [x] **Trang lỗi** → JSON cho API, HTML cho navigation
- [x] **Triển khai thực tế** → Dockerfile multi-stage, TLS termination, đặt config ở đâu

## 4 khái niệm cấu hình — đủ cho 90% tình huống thật

```
http {                              # cấu hình chung
  upstream ten_nhom { ... }         # ④ NHÓM backend để chia tải
  server {                          # ① MỘT website (tên miền / cổng)
    location / { root ...; }        # ② nhóm đường dẫn -> đọc file
    location /api/ {
      proxy_pass http://ten_nhom;   # ③ nhóm đường dẫn -> đẩy sang backend
    }
  }
}
```

## Lý thuyết
| File | Nội dung |
|---|---|
| [theory/01-nginx-la-gi.md](theory/01-nginx-la-gi.md) | Định nghĩa, phép so sánh lễ tân, 6 vai trò của nginx |
| [theory/02-cors-same-origin.md](theory/02-cors-same-origin.md) | **Ai thực sự chặn CORS**, origin là gì, vì sao nginx làm CORS biến mất |
| [theory/03-cau-hinh-co-ban.md](theory/03-cau-hinh-co-ban.md) | `server`/`location`/`proxy_pass`, 4 header bắt buộc, bẫy `try_files` |
| [theory/04-load-balancing.md](theory/04-load-balancing.md) | `upstream`, 4 thuật toán, passive health check, bẫy session, SPOF |
| [theory/05-logging-tracing.md](theory/05-logging-tracing.md) | `log_format`, log riêng từng location, `$request_id`, bẫy Docker stdout |
| [theory/06-error-page.md](theory/06-error-page.md) | JSON vs HTML, `location @ten`, phân biệt 502/503/504 |
| [theory/07-trien-khai-thuc-te.md](theory/07-trien-khai-thuc-te.md) | Đặt config ở đâu, Dockerfile multi-stage, cache, gzip, TLS |

## Thực hành
| Step | Folder | Chạy thế nào |
|------|--------|--------------|
| 01 | [practice/step-01-khong-co-nginx/](practice/step-01-khong-co-nginx/) | 2 terminal: `node api/server.mjs 8080 api-1` + `node serve-web.mjs 3000` |
| 02 | [practice/step-02-reverse-proxy/](practice/step-02-reverse-proxy/) | nginx qua Docker, mount `nginx.conf` + `web/` |
| 03 | [practice/step-03-load-balancing/](practice/step-03-load-balancing/) | 3 backend 8080/8081/8082 + nginx `upstream` |
| 04 | [practice/step-04-logging/](practice/step-04-logging/) | Log FE và API tách riêng, ghi ra `logs/` |
| 05 | [practice/step-05-production/](practice/step-05-production/) | 2 mẫu triển khai thật (repo FE / repo hạ tầng) — chỉ để đọc |

**Lệnh chạy nginx (đổi tên step cho phù hợp):**
```powershell
$P = "c:\Users\CuongDN14\Desktop\My-Space\improve-kill\nginx\practice\step-03-load-balancing"
docker run --rm -d --name nginx-lab -p 8000:80 `
  -v "$P\nginx.conf:/etc/nginx/nginx.conf:ro" `
  -v "$P\web:/usr/share/nginx/html:ro" nginx:alpine

docker exec nginx-lab nginx -t          # LUÔN kiểm tra trước
docker exec nginx-lab nginx -s reload
docker logs -f nginx-lab
docker rm -f nginx-lab                  # dọn dẹp
```

## Bản ghi buổi học
📄 [docs/session-2026-09-03.md](docs/session-2026-09-03.md) — **nguyên văn cuộc trò chuyện**,
kèm phụ lục 13 số liệu đo được và bảng 10 lỗi gặp thật.

## 7 điều đáng nhớ nhất

1. **CORS là luật của TRÌNH DUYỆT, không phải của server.** Server chỉ *cấp phép*; người chặn
   luôn là trình duyệt. Đó là lý do Postman/curl luôn chạy được.
2. **Nginx không "sửa" CORS — nó làm CORS không bao giờ xảy ra**, bằng cách gộp FE và API về
   cùng một origin. Đừng vá triệu chứng khi có thể đổi cấu trúc.
3. **`try_files ... /index.html` khiến mọi URL sai trả 200 + HTML.** Đây là nguồn gốc của
   lỗi `Unexpected token '<'`.
4. **Thiếu `X-Forwarded-For` / `X-Forwarded-Proto` → backend mất IP thật của user và tưởng
   mọi thứ là HTTP.** Gây log sai IP và vòng lặp redirect.
5. **Load balancer không TẠO RA khả năng scale — nó chỉ LỘ RA việc app có stateless hay không.**
   Session trong RAM + load balancing = user bị đăng xuất ngẫu nhiên.
6. **Không ai xoá bỏ được SPOF — chỉ đẩy nó xuống tầng đáng tin cậy hơn**, rồi dừng lại.
7. **`nginx -t` trước mọi `nginx -s reload`.** Sai config khi reload gây sập nhiều hơn cả
   việc nginx tự crash.

## Còn nợ / có thể học tiếp
- TLS thực hành (tự ký chứng chỉ, chạy HTTPS trên localhost, Let's Encrypt + certbot)
- `limit_req` / `limit_conn` — rate limiting chống spam và DDoS nhẹ
- `proxy_cache` — nginx cache phản hồi của backend
- WebSocket qua nginx (`Upgrade` / `Connection` header)
- Kubernetes Ingress — nginx dưới dạng YAML
