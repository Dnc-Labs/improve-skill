# 6. Trang lỗi & status code

## Nguyên tắc: API trả JSON, navigation trả HTML

> **Trả HTML cho một lời gọi API là SAI — đó chính là nguyên nhân sinh ra
> lỗi `Unexpected token '<'`.**

`fetch()` mong đợi JSON. Nginx trả `<html>...`. Frontend gọi `res.json()` → nổ,
và thông báo lỗi chẳng liên quan gì tới nguyên nhân thật.

| Loại request | Khi backend chết thì trả gì |
|---|---|
| Người dùng mở trang (`/`, `/gio-hang`) | **HTML** — trang bảo trì |
| Frontend gọi API (`/api/...`) | **JSON** — để code xử lý được |

## Cấu hình

```nginx
location /api/ {
  proxy_pass http://api_cluster;
  proxy_intercept_errors on;              # bắt lỗi 5xx từ backend để nginx tự xử
  error_page 502 503 504 = @api_down;     # đẩy sang xử lý riêng cho API
}

location @api_down {                      # named location
  default_type application/json;
  add_header Retry-After 30 always;
  return 503 '{"error":"SERVICE_UNAVAILABLE","message":"He thong dang bao tri."}';
}

# Tầng server: lỗi khi NGƯỜI DÙNG MỞ TRANG -> HTML
error_page 502 503 504 /maintenance.html;
location = /maintenance.html {
  root /usr/share/nginx/html;
  # internal;   <- bỏ dòng này nếu muốn JS fetch được file
}
```

### Bốn chi tiết cú pháp

| Cú pháp | Ý nghĩa |
|---|---|
| `location @ten` | **Named location** — không khớp URL nào, chỉ gọi nội bộ từ `error_page`/`try_files` |
| `error_page ... = @ten` | Dấu **`=`** đổi luôn status code thành status của đích. Bỏ `=` thì giữ nguyên 502 |
| `return 503 '...'` | Trả thẳng nội dung, **không cần file trên đĩa** |
| `internal;` | Chỉ nginx gọi nội bộ được; user gõ thẳng URL → 404 |

## Frontend xử lý

```js
const res = await fetch('/api/products');

// LUÔN log, không nhét vào trong if
console.log('res:', res.status, 'ok =', res.ok, res.headers.get('content-type'));

// fetch() KHÔNG tự ném lỗi khi gặp 4xx/5xx. PHẢI tự kiểm tra res.ok.
if (!res.ok) {
  const info = await res.json().catch(() => ({ message: 'Không rõ nguyên nhân' }));
  const html = await fetch('/maintenance.html').then(r => r.text());
  document.body.innerHTML = html;
  return;
}
const data = await res.json();
```

> **`fetch()` chỉ ném lỗi khi TẦNG MẠNG hỏng** (mất mạng, DNS sai, nginx chết).
> Gặp 404/500 nó vẫn coi là "thành công" — phải tự kiểm tra `res.ok`.
> Khác với `axios` (axios tự ném lỗi khi status >= 400).

### Bẫy cú pháp JS đã gặp thật trong buổi học

```js
if (!res.ok) console.log(res.ok); return;    // <- thực chất là 2 câu lệnh!
```

`return` KHÔNG nằm trong `if` — nó luôn chạy, giết mọi dòng phía sau.
Và `console.log` chỉ chạy khi thất bại, nên lúc thành công không thấy log nào.

> **Luôn viết ngoặc nhọn cho `if`, kể cả một dòng.** Đây là lý do tồn tại của
> quy tắc lint `curly` trong ESLint. Java dính y hệt: `if (x) doA(); doB();` → `doB()` luôn chạy.

## Ba mã lỗi 5xx phải phân biệt được

| Mã | Nghĩa | Nguyên nhân thường gặp |
|---|---|---|
| **502** Bad Gateway | Nginx **liên lạc được** nhưng nhận phản hồi vô nghĩa / bị từ chối | Backend **chết**, crash, sai port |
| **504** Gateway Timeout | Backend **nhận** request nhưng **không trả lời kịp** | Query chậm, deadlock, backend treo |
| **503** Service Unavailable | **Không còn upstream khả dụng**, hoặc nginx quá tải | Cả cluster down, vượt `limit_conn` |

> **Quy tắc vàng: 5xx từ nginx nghĩa là vấn đề nằm SAU nginx.** Đừng mất thời gian sửa nginx
> — đi xem backend. Ngược lại, `404` kèm `Server: nginx` mà log ghi `upstream=-`
> thì lỗi nằm ở **chính config nginx**.

## Vì sao đổi 502 thành 503

- `502 Bad Gateway` mang nghĩa *"có gì đó hỏng"* — nghe như lỗi ngoài dự kiến
- `503 Service Unavailable` mang nghĩa *"tạm thời không phục vụ, quay lại sau"* — và
  **máy móc hiểu nó**: Google không hạ SEO, client tự retry, monitoring phân loại đúng

Kèm header gợi ý thời gian quay lại:
```nginx
add_header Retry-After 30 always;
```

> **Status code không phải để trang trí — nó là GIAO ƯỚC VỚI MÁY MÓC.**
> Chọn sai mã khiến CDN, crawler, retry logic và hệ thống giám sát hiểu sai tình trạng của bạn.

## So sánh trải nghiệm khi backend chết

| | Không nginx | Có nginx |
|---|---|---|
| Trang web | **Trắng** | ✅ Hiện bình thường |
| Lỗi trình duyệt nhận | `ERR_CONNECTION_REFUSED` | `HTTP 503` |
| Tầng của lỗi | **Tầng mạng** — không có HTTP nào | **Tầng HTTP** — có status hẳn hoi |
| Frontend bắt được? | Chỉ biết "fetch failed" | `res.status === 503` → xử lý được |
| Thông báo thân thiện? | ❌ không có gì để hiện | ✅ được |

> `ERR_CONNECTION_REFUSED` **không phải phản hồi HTTP**. Không status, không body, không header.
> Code chỉ nhận `TypeError: Failed to fetch` — cùng loại lỗi với mất mạng, CORS, DNS hỏng.
> Không phân biệt được.
