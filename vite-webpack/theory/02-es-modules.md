# 2. Native ES Modules — giải được 2, đẻ ra 2

```html
<script type="module" src="js/app.js"></script>
```
Một dòng duy nhất. Chỉ khai báo **entry point**; trình duyệt tự đọc `import` để tìm phần còn lại.

## `type="module"` đổi 5 luật

| | `<script>` thường | `<script type="module">` |
|---|---|---|
| Top-level scope | `window` (chung) | **Riêng từng file** |
| `import`/`export` | không | có |
| Thời điểm chạy | chặn HTML, chạy ngay | tự động `defer` |
| Strict mode | không | **luôn bật** |
| Bị import nhiều nơi | chạy nhiều lần | **chạy đúng 1 lần**, cache lại |

Chứng minh module scope:
```js
total          // ReferenceError: total is not defined
window.total   // undefined
```

> Trước: mọi file **mặc định public**, muốn private phải lách (IIFE, namespace).
> Sau: mọi file **mặc định private**, muốn public phải `export`.

## VĐ mới #1 — Bắt buộc phải có HTTP server
ESM không chạy qua `file://` (CORS). Đây là **lý do dev server tồn tại**.

Phụ chú: mở bằng `file://` thì `window.onerror` chỉ nhận được `"Script error."`
(trình duyệt xoá chi tiết vì coi mỗi file là origin lạ) — debug rất khổ.

## VĐ mới #2 — Request waterfall

> Trình duyệt **không thể biết** `mod-05.js` tồn tại, cho tới khi đã tải xong và parse `mod-04.js`.

Nó không có bản đồ; dò từng bước, mỗi bước là **một round trip mạng**.

Số đo thật (23 file, delay giả lập 100ms): **~2.600ms**.

Nhìn cột Initiator để thấy cấu trúc:
```
utils.js   <- app.js:3   ┐
cart.js    <- app.js:4   ├─ SONG SONG (cùng tầng)
mod-00.js  <- app.js:5   ┘
mod-01.js  <- mod-00.js  ┐
mod-02.js  <- mod-01.js  ├─ NỐI ĐUÔI NHAU
...                      ┘
```

> **Thời gian quyết định bởi ĐỘ SÂU của chuỗi phụ thuộc, không phải SỐ LƯỢNG file.**
> (Cùng nguyên lý với backend: 100 query song song nhanh hơn 10 query nối tiếp.)

## VĐ3 vẫn tắc — bare specifier

```js
import dayjs from 'dayjs';
```
```
Uncaught TypeError: Failed to resolve module specifier "dayjs".
```

Đọc kỹ: **không phải** "không tìm thấy", mà là **"không biết đi tìm ở đâu"**.

- `'./utils.js'` là **đường dẫn** => trình duyệt biết `GET /js/utils.js`
- `'dayjs'` là một **cái tên** (bare specifier) => trình duyệt không có luật nào để đổi tên thành URL

**`npm install` bao nhiêu package cũng vô ích — trình duyệt không biết `node_modules` là gì.**

Đối chiếu Java: `import org.apache.commons...` chạy được nhờ **classpath**.
`node_modules` là "classpath" của JS, nhưng **chỉ Node.js hiểu**, trình duyệt thì không.

## Bảng tổng kết

| Vấn đề | `<script>` thường | Native ESM |
|---|---|---|
| 1. Scope chung | ❌ | ✅ Đã giải quyết |
| 2. Thứ tự bằng tay | ❌ | ✅ Đã giải quyết |
| 3. Package npm | ❌ | ❌ Vẫn tắc |
| 4. Cần HTTP server | ✅ chạy `file://` được | ❌ **Vấn đề MỚI** |
| 5. Request waterfall | ✅ (3 request) | ❌ **Vấn đề MỚI** |

> Một giải pháp hiếm khi thuần lợi — nó **dịch chuyển** vấn đề sang chỗ khác.
