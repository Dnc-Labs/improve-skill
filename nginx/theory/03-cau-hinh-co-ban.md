# 3. Cấu hình cơ bản — `server` / `location` / `proxy_pass`

## Cấu trúc lồng nhau như búp bê Nga

```
http {  ─────────────────── cấu hình chung cho mọi website
  server {  ─────────────── MỘT website (một tên miền / một cổng)
    location {  ─────────── MỘT nhóm đường dẫn trong website đó
```

## ① `server` — "tôi phục vụ website nào"

```nginx
listen 80;
server_name localhost;
```

Một nginx chạy được **nhiều** `server` block cùng lúc, mỗi block một tên miền.
Đây là cách một máy chủ duy nhất phục vụ 50 website (**virtual host**).

## ② `location` — "đường dẫn này thì làm gì"

Trái tim của nginx:

```nginx
location / {                          # nhóm 1: mọi thứ còn lại
  root /usr/share/nginx/html;         #   -> ĐỌC FILE từ đĩa
}

location /api/ {                      # nhóm 2: bắt đầu bằng /api/
  proxy_pass http://backend:8080;     #   -> ĐẨY đi nơi khác
}
```

Nginx chọn location theo độ **cụ thể**, KHÔNG theo thứ tự viết.
`/api/products` khớp cả hai, nhưng `/api/` cụ thể hơn `/` nên thắng.

| Cú pháp | Nghĩa |
|---|---|
| `location /abc` | Tiền tố — khớp mọi URL bắt đầu bằng `/abc` |
| `location = /abc` | **Khớp chính xác**, nhanh nhất |
| `location ~ \.php$` | Biểu thức chính quy, phân biệt hoa thường |
| `location @ten` | **Named location** — không khớp URL, chỉ gọi nội bộ (`error_page`, `try_files`) |

## ③ `proxy_pass` — "đẩy sang đâu"

Một dòng này biến nginx từ *web server* thành *reverse proxy*.

### 4 header BẮT BUỘC đi kèm — chỗ 90% người mới bỏ sót

```nginx
proxy_set_header Host              $host;
proxy_set_header X-Real-IP         $remote_addr;
proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
proxy_set_header X-Forwarded-Proto $scheme;
```

**Vì sao cần?** Backend không còn nói chuyện trực tiếp với người dùng — nó chỉ thấy nginx.
Nên `request.getRemoteAddr()` trong Spring Boot sẽ trả về **IP của nginx**, không phải IP user.

Mọi thứ dựa vào IP đều hỏng: rate limiting, audit log, chống gian lận, geo-blocking.

> Bug kinh điển khi lên production: *"log ghi toàn IP 10.0.0.5, tất cả user cùng một IP"*.
> Nguyên nhân luôn là thiếu mấy dòng này (hoặc backend chưa cấu hình để tin chúng).

Với Spring Boot, bật nhận header bằng:
```properties
server.forward-headers-strategy=NATIVE
```

## Cái bẫy `try_files` — SPA fallback

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

Nghĩa: *"thử tìm file `$uri`; không thấy thử thư mục `$uri/`; vẫn không thấy thì trả `/index.html`"*.

**Bắt buộc cho SPA** (React Router, Vue Router): khi user gõ thẳng `congty.com/san-pham/123`
hoặc F5 ở đó, trên đĩa không có file `san-pham/123.html`. Không có dòng này -> 404.

**Nhưng cái giá:**

> **Mọi đường dẫn gõ sai đều trả `200 OK` + HTML, thay vì `404`.**

Hậu quả (đã gặp thật trong buổi học): sai một ký tự trong `location /api/` ->
frontend gọi API nhận về HTML với status 200:

```js
const res = await fetch('/api/products');
console.log(res.ok);            // true (!!) vì 200
const data = await res.json();  // 💥 Unexpected token '<', "<!doctype "...
```

> **Nếu gặp lỗi `Unexpected token '<'`: 99% là server trả HTML thay vì JSON.**
> Dấu `<` chính là ký tự đầu của `<!doctype html>`. Thường do routing sai hoặc file không tồn tại.

Cách phòng: xem [06-error-page.md](06-error-page.md) — trả JSON cho `/api/`, HTML cho navigation.

## Phân biệt 404 của nginx với 404 của backend

| Dấu hiệu | 404 từ **nginx** | 404 từ **backend** |
|---|---|---|
| Header `Server:` | `nginx/1.31.5` | thường có tên app server |
| Body | HTML mặc định nginx | JSON của bạn |
| Log | `upstream=-` | `upstream=192.168.65.254:8080` |

> **Cột `upstream` là cách nhanh nhất.** `upstream=-` nghĩa là request
> **chưa từng chạm tới backend** — lỗi nằm ở nginx.

## Nạp lại config

```bash
nginx -t          # KIỂM TRA cú pháp, KHÔNG áp dụng
nginx -s reload   # nạp lại, không rớt kết nối đang chạy
```

> **LUÔN `-t` trước khi `-s reload`.** Nếu `-t` báo lỗi thì `reload` không được thực hiện,
> nginx cũ vẫn chạy nguyên. Thói quen này cứu bạn khỏi việc làm sập production lúc 2h sáng.
> Sai config khi reload là nguyên nhân sập nhiều hơn cả việc nginx tự crash.
