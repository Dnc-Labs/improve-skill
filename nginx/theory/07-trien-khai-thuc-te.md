# 7. Triển khai thực tế

## Câu hỏi 1: Có cần một server riêng cho nginx không?

**Không bắt buộc.** Cái bắt buộc là **process riêng**, không phải **máy riêng**.

| Mô hình | Nginx nằm ở đâu | Phù hợp khi |
|---|---|---|
| **① Cùng máy với app** | Cài trực tiếp, chạy cạnh Spring Boot trên cùng VPS | Dự án nhỏ, 1 server |
| **② Container trong `docker-compose`** | Một service cạnh các service khác | **Phổ biến nhất** cho nhỏ–vừa |
| **③ Máy/cụm riêng** | 2+ VM chuyên làm gateway | Traffic lớn, scale riêng |
| **④ Kubernetes / Cloud** | **Ingress Controller** hoặc **ALB** | Hệ thống lớn |

> Ở mô hình ④, bạn **thường không viết `nginx.conf` nữa** — bạn khai báo một `Ingress`
> bằng YAML, và Ingress Controller (thường chính là nginx) tự sinh config.
> Kiến thức vẫn dùng được, nhưng chuyển thành `annotations`.

## Câu hỏi 2: File nginx.conf để ở đâu?

> **Config sống cùng thứ mà nó gắn bó nhất.**

### Cách A — nginx chỉ serve FE → để trong repo FE

```
frontend/
├── src/
├── package.json
├── vite.config.js
├── nginx.conf          ← ở đây
└── Dockerfile          ← multi-stage
```

**Dockerfile multi-stage — mẫu kinh điển:**

```dockerfile
# STAGE 1: BUILD
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./      # copy package TRƯỚC để tận dụng Docker layer cache
RUN npm ci
COPY . .
RUN npm run build          # sinh ra dist/

# STAGE 2: RUNTIME
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html   # chỉ lấy KẾT QUẢ
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
```

> **Node chỉ cần thiết lúc BUILD. Lúc CHẠY, ứng dụng React chỉ là HTML/CSS/JS tĩnh
> — không cần Node, không cần `node_modules`.**

Kết quả: image **~25MB** thay vì ~300MB. Ít RAM, khởi động nhanh,
**bề mặt tấn công nhỏ hơn nhiều** (không có Node runtime để khai thác).

Và đây là câu trả lời cho *"deploy React thì chạy `npm start` à?"* → **Không.**
`npm run dev` / `npm start` chỉ dành cho máy dev.

Lưu ý thứ tự `COPY` trong Dockerfile: copy `package*.json` trước, `npm ci`, rồi mới copy source.
Docker cache theo từng lớp — source đổi liên tục, dependency hiếm khi đổi.
**Đúng nguyên tắc "tách phần ổn định khỏi phần hay đổi" đã học ở buổi Vite.**

### Cách B — nginx là cổng chung nhiều service → repo riêng

```
infra/
├── docker-compose.yml
└── nginx/
    ├── nginx.conf          ← cấu hình chung
    └── conf.d/
        └── app.conf        ← mỗi tên miền một file
```

**Chi tiết quan trọng nhất trong `docker-compose.yml`:**

```yaml
nginx:
  ports: ["80:80", "443:443"]    # ← CHỈ nginx mở ra Internet
api:
  expose: ["8080"]               # ← chỉ mạng nội bộ Docker thấy được
```

`ports` = mở ra thế giới. `expose` = chỉ container khác trong cùng mạng gọi được.

> **Backend không có địa chỉ nào mà Internet chạm tới được.** Kể cả biết chính xác IP máy chủ,
> hacker vẫn không gọi thẳng vào `:8080`. Mọi thứ **bắt buộc** qua nginx — nơi đặt
> rate limiting, chặn IP, xác thực.
>
> Đây là **lớp bảo mật thật**, không phải chỉ tiện lợi. Và là một trong những lý do
> lớn nhất để dùng reverse proxy.

Gọi nhau bằng **tên service**: `proxy_pass http://api:8080` — Docker tự phân giải thành IP.
Không cần biết IP, không cấu hình cứng.

## Cache — dùng đúng kiến thức buổi Vite

```nginx
location /assets/ {                    # file có [contenthash] trong tên
  expires 1y;
  add_header Cache-Control "public, immutable";
  access_log off;
}

location = /index.html {               # tên cố định, nội dung đổi mỗi lần deploy
  add_header Cache-Control "no-cache, must-revalidate";
}
```

`index-DIfNGSAF.js` — **nội dung đổi thì TÊN đổi**, nên cache vĩnh viễn là an toàn tuyệt đối.
`index.html` giữ nguyên tên nhưng trỏ tới hash mới — cache nó = **user mắc kẹt ở bản cũ mãi mãi**.

> Bug deploy kinh điển: *"em deploy rồi mà khách vẫn thấy giao diện cũ."*
> Nguyên nhân gần như luôn là cache `index.html` sai.

## Gzip

```nginx
gzip on;
gzip_vary on;                  # báo cache biết có 2 phiên bản (nén / không nén)
gzip_min_length 1024;          # file < 1KB nén không bõ
gzip_types text/plain text/css application/json application/javascript
           text/javascript application/xml image/svg+xml;
```

Giảm 60–80% dung lượng truyền. **KHÔNG nén ảnh jpg/png/webp** — chúng đã nén sẵn,
nén lại chỉ tốn CPU.

## TLS termination — lý do phổ biến NHẤT để dùng nginx

```nginx
server {
  listen 443 ssl;
  http2 on;
  ssl_certificate     /etc/nginx/certs/fullchain.pem;
  ssl_certificate_key /etc/nginx/certs/privkey.pem;
  ssl_protocols       TLSv1.2 TLSv1.3;

  location /api/ {
    proxy_pass http://api_cluster;      # chú ý: http, KHÔNG phải https
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}

# Chuyển hướng toàn bộ HTTP sang HTTPS
server {
  listen 80;
  server_name congty.com;
  return 301 https://$host$request_uri;
}
```

```
Người dùng ══HTTPS══► nginx ──HTTP──► backend
           (mã hoá)         (mạng nội bộ, không mã hoá)
```

Nginx **gỡ lớp mã hoá** rồi mới chuyển tiếp. Nghĩa là:
- Spring Boot **không cần biết gì về SSL** — không keystore, không chứng chỉ
- Gia hạn chứng chỉ (Let's Encrypt 90 ngày/lần) chỉ làm ở **một chỗ**
- Backend đỡ tốn CPU cho mã hoá

### Vì sao `X-Forwarded-Proto` cực kỳ quan trọng

Backend chỉ thấy `http://`. Nếu Spring Boot tự sinh URL (redirect sau login, link trong email),
nó sẽ sinh ra `http://...` → trình duyệt chặn vì lẫn nội dung không an toàn.

Header này là cách nginx nói: *"người dùng thật đang dùng HTTPS đấy."*

```properties
server.forward-headers-strategy=NATIVE
```

> Quên dòng đó: đăng nhập xong bị đá về `http://`, hoặc **vòng lặp redirect vô tận**.
> Một trong những lỗi tốn thời gian nhất khi lần đầu đưa app ra sau reverse proxy.

## Header bảo mật cơ bản

```nginx
add_header X-Frame-Options        "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff"    always;
add_header Referrer-Policy        "strict-origin-when-cross-origin" always;

server_tokens off;            # ẩn số phiên bản nginx khỏi header Server
client_max_body_size 10m;     # giới hạn upload (mặc định CHỈ 1m!)
```

## Lúc DEV thì KHÔNG dùng nginx

```js
// vite.config.js
export default defineConfig({
  server: {
    proxy: {
      '/api': 'http://localhost:8080',   // Vite dev server làm đúng việc của nginx
    },
  },
});
```

**Vite dev server có sẵn tính năng reverse proxy.** Viết `fetch('/api/products')` — hệt như
production — và Vite chuyển tiếp sang Spring Boot. Không CORS, không cần biến môi trường,
không cần chạy Docker lúc code.

| | Ai proxy `/api` |
|---|---|
| Development | **Vite dev server** |
| Production | **nginx** |

Code frontend **giống hệt nhau** ở cả hai.

> Đây là lời giải cho vấn đề **"build once, deploy many"**: dùng đường dẫn tương đối
> thì **không cần biến môi trường nào cả**.
>
> Nhắc lại vì sao vấn đề đó tồn tại: biến env của frontend bị **nướng cứng vào bundle
> lúc BUILD**, không phải lúc chạy (code chạy trong trình duyệt, không có `process.env`).
> Nên mỗi môi trường cần một bản build riêng — phá vỡ nguyên tắc "build once, deploy many"
> mà Java đã quen (một file `.jar`, đổi môi trường bằng `application-prod.yml`).

## Tóm tắt

| Câu hỏi | Trả lời |
|---|---|
| Cần server riêng cho nginx? | **Không.** Cần *process* riêng. Nhỏ–vừa: một container trong `docker-compose` |
| Config để trong repo FE? | **Tuỳ vai trò.** Chỉ serve FE → repo FE (kèm Dockerfile multi-stage). Cổng chung nhiều service → repo hạ tầng riêng |
| Lúc dev có cần nginx? | **Không.** Dùng `server.proxy` của Vite |
