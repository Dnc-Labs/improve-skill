# 5. Logging & truy vết

## Hai loại "log FE" — nginx chỉ thấy MỘT

| Loại | Nội dung | Nginx thấy? |
|---|---|---|
| **① Log truy cập file FE** | Ai tải `index.html`, `app.js` — lúc nào, status gì, bao nhiêu byte | ✅ Thấy hết |
| **② Log chạy trong trình duyệt** | `console.log`, lỗi JS, exception React | ❌ Không thấy gì |

Loại ② xảy ra **trên máy người dùng**, sau khi nginx đã giao file xong.
Nginx là *người đưa thư* — biết đã giao gói hàng, không biết bạn mở ra làm gì.

## `access_log` đặt được TRONG TỪNG `location`

```nginx
location / {
  access_log /var/log/nginx/frontend.log fe;    # log FE ra file riêng
}
location /api/ {
  access_log /var/log/nginx/api.log api;        # log API ra file khác
}
```

Không còn cảnh mọi thứ trộn chung một file.

## `log_format` — tự quyết định ghi gì

| Biến | Ý nghĩa | Dùng để |
|---|---|---|
| `$status` | Mã HTTP | Tìm lỗi 4xx/5xx |
| `$body_bytes_sent` | Số byte trả về | Phát hiện file phình bất thường |
| `$request_time` | **Tổng** thời gian nginx xử lý | Đo trải nghiệm thật của user |
| `$upstream_response_time` | Thời gian **backend** trả lời | So với trên → biết chậm ở đâu |
| `$upstream_addr` | Backend nào đã xử lý | Debug load balancing |
| `$http_referer` | Đến từ trang nào | Truy vết luồng đi |
| `$http_user_agent` | Trình duyệt / thiết bị | Bug chỉ xảy ra trên Safari? |
| `$request_id` | Mã ngẫu nhiên **duy nhất** mỗi request | **Truy vết xuyên hệ thống** |

**Cặp `$request_time` / `$upstream_response_time` là công cụ chẩn đoán mạnh nhất:**

```
nginx=0.009s | backend=0.008s   ->  backend chậm, nginx vô can
nginx=2.500s | backend=0.010s   ->  backend nhanh, nghẽn ở nginx/mạng
```

Không có hai con số này, bạn chỉ biết *"chậm"* mà không biết **chậm ở đâu**.

## Ví dụ log_format đã dùng trong buổi học

```nginx
log_format fe  '[FE ] $time_iso8601 | $remote_addr | "$request" | $status '
               '| ${body_bytes_sent}b | ref="$http_referer" | rid=$request_id';

log_format api '[API] $time_iso8601 | $remote_addr | "$request" | $status '
               '| nginx=${request_time}s | backend=${upstream_response_time}s '
               '| upstream=$upstream_addr | rid=$request_id';
```

Kết quả thật:
```
[FE ] 2026-09-04T04:30:50 | 172.17.0.1 | "GET /app.js HTTP/1.1" | 200 | 1039b | ref="-" | rid=990c99...
[API] 2026-09-04T04:30:50 | 172.17.0.1 | "GET /api/products"    | 200 | nginx=0.009s | backend=0.008s | upstream=...:8080 | rid=86b426db...
```

## `$request_id` — kỹ thuật đáng giá nhất

```nginx
proxy_set_header X-Request-ID $request_id;
```

Nginx sinh mã ngẫu nhiên duy nhất cho MỖI request, ghi vào log của mình,
**và gắn vào header gửi sang backend**. Backend đọc lại rồi ghi vào log của nó.

**Kết quả đo thật trong buổi học:**
```
nginx   ->  rid=86b426db107e7c19c5aba289ccf24a54  GET /api/products  200  backend=0.008s
backend ->  rid=86b426db107e7c19c5aba289ccf24a54  GET /api/products  đã trả 3 sản phẩm
```

**Cách làm với Spring Boot** — nhét vào `MDC` để mọi dòng log tự động kèm mã:

```java
@Component
public class RequestIdFilter extends OncePerRequestFilter {
  protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    String rid = req.getHeader("X-Request-ID");
    MDC.put("requestId", rid != null ? rid : UUID.randomUUID().toString());
    try { chain.doFilter(req, res); } finally { MDC.clear(); }
  }
}
```
Rồi thêm `%X{requestId}` vào pattern log.

> Khi hệ thống có 5 microservice, đây là **khác biệt giữa debug 3 phút và debug 3 ngày**.
> Kỹ thuật này là nền tảng của **distributed tracing** (Zipkin, Jaeger, OpenTelemetry).

## Cái bẫy Docker: log đi ra stdout

Image nginx chính thức cố tình làm:
```
/var/log/nginx/access.log  ->  /dev/stdout
/var/log/nginx/error.log   ->  /dev/stderr
```

Chúng là **symlink**, không phải file thật. Nên `cat /var/log/nginx/access.log` ra **rỗng**
(đã gặp thật trong buổi học).

Quy tắc trong thế giới container: **ứng dụng không tự ghi file log — nó in ra stdout,
để hạ tầng bên ngoài thu gom.**

```powershell
docker logs -f nginx-lab                    # cách mặc định
Get-Content -Wait .\logs\frontend.log       # khi đã mount thư mục thật đè lên symlink
```

> Production hầu như luôn dùng cách 1 — log ra stdout rồi Docker/K8s đẩy sang
> Loki, ELK, CloudWatch. **Ghi file trong container là anti-pattern**:
> container chết là mất log, và file phình đầy đĩa.

Log dạng **JSON** để công cụ đọc được ngay:
```nginx
log_format json escape=json '{"time":"$time_iso8601","status":$status,"rt":$request_time,"rid":"$request_id"}';
```

## Log phía trình duyệt — nginx bó tay

**1. Dịch vụ theo dõi lỗi (chuẩn):** Sentry, Rollbar, Datadog RUM. Nhúng vào FE,
tự bắt mọi exception chưa xử lý và gửi về kèm stack trace, trình duyệt, các thao tác dẫn tới lỗi.

**2. Tự làm endpoint nhận log:**
```js
window.onerror = (msg, src, line, col, err) => {
  navigator.sendBeacon('/api/client-log', JSON.stringify({
    msg, src, line, stack: err?.stack, url: location.href, ua: navigator.userAgent
  }));
};
```
`sendBeacon` gửi được cả khi trang đang đóng.

**3. Nhớ upload source map.** Bundle production đã minify → stack trace là `a.b.c is not a function`.
Phải đẩy source map lên Sentry để dịch ngược về tên hàm thật.
(Nối trực tiếp với buổi Vite: `devtool: 'source-map'` / `build.sourcemap: true`.)

## Lệnh dùng hằng ngày

```powershell
Get-Content -Wait .\logs\frontend.log                        # theo dõi thời gian thực
Select-String -Pattern '\| (4|5)\d\d \|' .\logs\api.log      # chỉ xem request lỗi
Select-String -Pattern 'nginx=[1-9]\.' .\logs\api.log        # request chậm hơn 1 giây
Select-String -Pattern '86b426db' .\logs\*.log               # truy vết 1 request qua CẢ HAI tầng
```

## Xoay vòng log — BẮT BUỘC trên production

Không có nó, file log ăn hết ổ đĩa rồi làm sập server.
- Linux: `logrotate`
- Docker: `--log-opt max-size=10m --log-opt max-file=3`
