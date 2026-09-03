# Vite & Webpack — Bundler thực sự là gì

**Ngày học:** 2026-09-03 · **Trạng thái:** ✅ Hoàn thành

## Câu hỏi mở đầu (của học viên)
1. Vite/Webpack có phải chỉ dùng cho React không? → **Không.** Chúng không biết React là gì.
2. Có nhúng được vào dự án HTML thuần không? → **Được.** Nhưng câu hỏi đúng là *có NÊN không*.

## Mục tiêu buổi học
- [x] Hiểu **vấn đề** bundler sinh ra để giải quyết (chứ không phải cách config nó)
- [x] Tự tay dựng project HTML thuần **không bundler** → thấy pain point
- [x] Nâng cấp lên **native ES Modules** → thấy nó giải quyết gì, còn thiếu gì
- [x] Áp **Webpack** → hiểu entry / output / loader / plugin
- [x] Áp **Vite** → hiểu tại sao dev nhanh hơn hẳn (đo bằng benchmark thật)
- [x] Trả lời được: **khi nào KHÔNG cần bundler**

## Ba câu hỏi gốc mà mọi thứ xoay quanh

Trình duyệt (thời đó) không có **module system**, nên thiếu 3 thứ:

| # | Thiếu gì | `<script>` | ESM | Bundler |
|---|---|---|---|---|
| 1 | Scope riêng cho từng file | ❌ | ✅ | ✅ |
| 2 | Khai báo phụ thuộc trong code | ❌ | ✅ | ✅ |
| 3 | Định danh package npm (bare specifier) | ❌ | ❌ | ✅ |
| 4 | *(VĐ mới của ESM)* cần HTTP server | ✅ | ❌ | tuỳ output |
| 5 | *(VĐ mới của ESM)* request waterfall | ✅ | ❌ | ✅ |

## Lý thuyết
| File | Nội dung |
|---|---|
| [theory/01-van-de-goc.md](theory/01-van-de-goc.md) | Global scope, thứ tự script, tại sao CDN không phải giải pháp |
| [theory/02-es-modules.md](theory/02-es-modules.md) | `type="module"`, module scope, waterfall, bare specifier |
| [theory/03-webpack.md](theory/03-webpack.md) | entry / output / loader / plugin, bẫy `"type": "commonjs"`, chi phí `O(n)` |
| [theory/04-vite.md](theory/04-vite.md) | Chiến lược kép dev/prod, pre-bundling, HMR `O(1)`, benchmark, khi nào ĐỪNG dùng |
| [theory/05-quyet-dinh.md](theory/05-quyet-dinh.md) | Khung quyết định: có nên dùng bundler / chọn cái nào |

## Thực hành
| Step | Folder | Chạy thế nào |
|------|--------|--------------|
| 01 | [practice/step-01-no-bundler/](practice/step-01-no-bundler/) | Mở thẳng `index.html` (double-click) |
| 02 | [practice/step-02-es-modules/](practice/step-02-es-modules/) | `node server.mjs step-02-es-modules --delay=100` |
| 03 | [practice/step-03-webpack/](practice/step-03-webpack/) | `npm run build` / `npm run dev` |
| 04 | [practice/step-04-vite/](practice/step-04-vite/) | `npm run dev` / `npm run build` / `npm run preview` |
| — | [practice/benchmark/](practice/benchmark/) | `node gen.mjs 40 200` rồi `npx webpack` / `node measure-vite.mjs` |
| — | [practice/server.mjs](practice/server.mjs) | Static server zero-dependency, có `--delay=<ms>` giả lập mạng |

## Bản ghi buổi học
📄 [docs/session-2026-09-03.md](docs/session-2026-09-03.md) — **nguyên văn cuộc trò chuyện**, kèm phụ lục số liệu đo và bảng lỗi gặp thật.

## 5 điều đáng nhớ nhất

1. **Global scope hỏng IM LẶNG.** Không error, chỉ sai giá trị. Lỗi nổ muộn đắt hơn lỗi nổ ngay.
2. **Thời gian load quyết định bởi ĐỘ SÂU chuỗi phụ thuộc, không phải SỐ LƯỢNG file.**
3. **`Failed to resolve` ≠ `not found`.** Trình duyệt không biết `node_modules` là gì — `npm install` bao nhiêu cũng vô ích.
4. **Webpack `O(n)`, Vite `O(1)`.** Không phải "viết tối ưu hơn" — khác nhau về độ phức tạp thuật toán. Đo được: module ×4 → Webpack chậm ×3.6, Vite đứng yên.
5. **Vite không phải "không bundle".** Nó bundle đúng phần **không thay đổi** (`node_modules`) và không bundle phần **hay thay đổi** (`src/`). Nguyên tắc này lặp lại ở Docker layer cache, Maven cache, CDN.

## Còn nợ / có thể học tiếp
- `webpack-dev-server` + HMR thật (buổi này chỉ dùng `--watch`)
- Code splitting & lazy loading (`import()` động)
- Import maps — cách giải bare specifier **không cần bundler**
- Rollup vs esbuild vs SWC — các engine bên dưới
- Tree shaking hoạt động thế nào, và tại sao nó hay thất bại
