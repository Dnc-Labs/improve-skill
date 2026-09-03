# 1. Vấn đề gốc: trình duyệt không có module system

Trước khi hiểu bundler, phải hiểu **thế giới không có bundler**.

## Ba vấn đề của `<script>` tag

```html
<script src="js/utils.js"></script>
<script src="js/cart.js"></script>
<script src="js/app.js"></script>
```

### VĐ1 — Scope chung (global scope pollution)
`var total = 0` ở top-level không tạo biến trong file, mà tạo **property trên `window`**.
Hai file cùng khai báo `total` => **chỉ có MỘT biến**, file sau đè file trước.

- Failure mode: **IM LẶNG**. Không error, chỉ sai giá trị.
- Đây là loại bug đắt nhất: nổ muộn, khó reproduce.

Đối chiếu Java: `window` giống một class khổng lồ mà **mọi field đều `public static`**.

### VĐ2 — Thứ tự script phải sắp bằng tay
Phụ thuộc là **thật** nhưng **vô hình với code** — không có `import`, chỉ có niềm tin.
Sắp đúng thứ tự = giải bài toán **topological sort** bằng tay, không có công cụ kiểm tra.

- "Thêm file mới vào cuối" KHÔNG an toàn: nếu file cũ dùng nó ở top-level thì vẫn chết.
- Sai thứ tự KHÔNG chắc báo lỗi: nếu phụ thuộc nằm trong hàm, lỗi nổ ra rất muộn.

### VĐ3 — Không dùng được package npm
Không có cách nào viết "tôi cần lodash" và để máy tự tìm.

## Tại sao CDN không phải giải pháp

| # | Nhược điểm | Vì sao đau |
|---|---|---|
| 1 | Không giải quyết scope | `window._`, `window.dayjs` — VĐ1 lặp lại |
| 2 | Tải toàn bộ thư viện | Cần 1 hàm, tải 70KB lodash |
| 3 | Thứ tự vẫn của bạn | VĐ2 lặp lại |
| 4 | Phụ thuộc bên thứ ba lúc runtime | CDN sập => app sập |
| 5 | Rủi ro supply chain | Không có integrity hash => code lạ chạy trên máy user |
| 6 | Không reproducible | `@latest` hôm nay khác ngày mai => CI/CD không tin cậy |
| 7 | Nâng version = sửa tay | 12 file HTML = sửa 12 chỗ |
| 8 | Mất DX | Không autocomplete, không type, không go-to-definition |
