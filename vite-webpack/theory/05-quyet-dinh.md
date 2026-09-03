# 5. Khung quyết định: có nên dùng bundler không?

## Câu hỏi gốc của buổi học

> "Vite/Webpack có phải chỉ dùng cho React không?"

**Không.** Webpack và Vite **hoàn toàn không biết React là gì**. Chúng là **build tool / bundler**.

React chỉ tình cờ là thư viện **bắt buộc phải có build step** (cú pháp JSX — `<div>` nằm trong
file `.js` — trình duyệt không hiểu). Nên React và bundler luôn đi cùng nhau, khiến người ta
tưởng chúng là một cặp.

Dùng được cho: Vue, Svelte, Angular, Solid, **TypeScript thuần**, **HTML/CSS/JS thuần**,
thư viện npm, Electron, Chrome extension, cả backend Node.js.

## Bundler mua cho bạn 6 thứ

Với mỗi dự án, đếm xem bạn cần mấy thứ:

| Bundler cho bạn | Landing page 3 file thuần? |
|---|---|
| Dùng được package npm | ❌ Không dùng npm |
| Module scope (hết biến đè nhau) | ❌ `type="module"` cho **miễn phí** |
| Gộp request, hết waterfall | ❌ 3 file thì waterfall không tồn tại |
| Minify, tree-shake | ⚠️ Có ích, nhưng tiết kiệm vài KB |
| Transpile (JSX/TS/Sass) | ❌ Không dùng |
| HMR | ⚠️ Tiện, nhưng Live Server của VS Code cũng đủ |

## Và bạn phải trả gì

- `node_modules` **50–100MB** cho một trang 3 file
- Một **build step**: sửa xong không xem được ngay
- Thêm `package.json`, `vite.config`, `dist/`, `.gitignore`
- Một dependency sẽ **mục** theo thời gian — 2 năm sau `npm install` báo lỗi
- Người khác muốn sửa trang phải **cài Node** trước

> **Bundler là giải pháp cho một VẤN ĐỀ CỤ THỂ. Không có vấn đề đó thì nó chỉ là chi phí.**

## Khi nào quyết định lật ngược — cài ngay khi chạm BẤT KỲ dòng nào

- ✅ Cần **một** package npm bất kỳ => bare specifier, tắc ngay
- ✅ Muốn dùng **TypeScript** => bắt buộc có build step
- ✅ Muốn **Sass / PostCSS / autoprefixer**
- ✅ Dự án vượt ~10 file JS => waterfall bắt đầu thật
- ✅ User ở mạng chậm, mỗi KB đều đáng giá

## Điểm chiến lược quan trọng nhất

> **Chi phí thêm Vite *sau* rất thấp.** Nếu viết bằng ES Modules chuẩn (`import`/`export`)
> ngay từ đầu, code đã **tương thích sẵn** với Vite. Thêm vào sau chỉ mất 5 phút.

Nên quyết định đúng KHÔNG phải "cài cho chắc", mà là:
**viết bằng ESM chuẩn, chưa cài gì cả, hoãn quyết định cho tới khi có lý do thật.**

Kỹ thuật này trong thiết kế phần mềm gọi là **deferring commitment** — trì hoãn cam kết
tới thời điểm cuối cùng có thể. Áp dụng cho việc chọn database, message queue, mọi thứ.

## Chọn Webpack hay Vite?

| Chọn **Vite** khi | Chọn **Webpack** khi |
|---|---|
| Dự án mới | Dự án cũ đã chạy Webpack ổn định |
| Ưu tiên tốc độ vòng lặp dev | Cần Module Federation |
| Config tiêu chuẩn là đủ | Cần loader/plugin đặc thù không có bản Vite |
| Team muốn ít config | Cần dev và prod **cùng một pipeline** |

Và luôn nhớ: **không migrate chỉ vì thứ mới hơn.** Phải có vấn đề đo được.
