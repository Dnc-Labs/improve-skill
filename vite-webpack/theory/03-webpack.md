# 3. Webpack

## Định nghĩa

> **Bundler = chương trình chạy TRƯỚC khi lên trình duyệt. Nó đóng vai "trình duyệt giả":
> tự đọc `import`, tự resolve `node_modules`, đi hết cây phụ thuộc, rồi gom tất cả
> thành vài file mà trình duyệt tải được trong 1–2 request.**

Nó **không phải** thứ để chạy React. Nó là thứ để **vá dòng 3 và dòng 5** trong bảng ESM.

## 4 khái niệm cốt lõi (chỉ có 4)

### ① `entry` — điểm xuất phát
```js
entry: './src/app.js'
```
Khai báo MỘT file. Webpack đứng đó, đọc từng `import`, bò đi khắp cây.
Đúng việc trình duyệt làm ở step-02 — nhưng ở **build time**, đọc từ ổ đĩa, nhanh hơn hàng nghìn lần.

### ② `output` — nơi đổ kết quả
```js
filename: 'bundle.[contenthash].js'
```
`[contenthash]` = hash của **nội dung**:
- nội dung không đổi => hash không đổi => trình duyệt dùng cache
- nội dung đổi => tên file đổi => buộc tải mới

Kỹ thuật này gọi là **cache busting**. Lý do bạn thấy `main.4f8a2b.js` ở mọi web hiện đại.

### ③ `module.rules` + `loader` — phiên dịch viên cho từng file
```js
{ test: /\.css$/i, use: ['style-loader', 'css-loader'] }
```
> **Webpack CHỈ hiểu JavaScript. Loader nhận vào file lạ, trả ra JavaScript.**

Chuỗi loader đọc **PHẢI sang TRÁI** (như hàm lồng: `style(css(file))`):
- `css-loader`  : đọc `.css` => biến thành JS module
- `style-loader`: lấy module đó => runtime tự chèn `<style>` vào `<head>`

**Đây là lý do React cần webpack:** `babel-loader` là phiên dịch viên `JSX` => `JS`.
React không đặc biệt — nó chỉ là một `loader` khác.

### ④ `plugins` — can thiệp toàn cục
Loader xử lý **từng file**; plugin làm việc ở tầm **toàn bộ build**.
`HtmlWebpackPlugin` tự chèn `<script src="bundle.<hash>.js">` — vì hash đổi mỗi lần build,
không ai sửa tay nổi.

## Bẫy: `"type": "commonjs"`

```
Module parse failed: 'import' and 'export' may appear only with 'sourceType: module'
```
`npm init -y` (npm 11) tự thêm `"type": "commonjs"` vào package.json.

| `"type"` | File `.js` được coi là |
|---|---|
| `"commonjs"` | CommonJS — chỉ `require()`, **cấm** `import` |
| `"module"` | ESM — chỉ `import`, **cấm** `require()` |
| *không có* | auto — webpack chấp nhận cả hai |

Đuôi file thắng tuyệt đối:

| Đuôi | Ý nghĩa |
|---|---|
| `.mjs` | **Luôn** ESM |
| `.cjs` | **Luôn** CommonJS |
| `.js` | Tuỳ `"type"` trong package.json gần nhất |

> Di sản của việc JS có **hai hệ module song song** suốt 10 năm (CommonJS 2009, ESM 2015).
> ~80% lỗi build kiểu "Cannot use import statement outside a module" đều từ đây.

## Kết quả đo được

| | step-02 (ESM thô) | step-03 (Webpack) |
|---|---|---|
| Số request | 23 | **1** |
| Thời gian (delay 100ms) | ~2.600ms | ~200ms |
| Bundle production | — | 13.735 bytes |
| Bundle development | — | 46.094 bytes (gấp 3.4×) |

Chênh 3.4× đến từ `minify` + `tree shaking` + bỏ code debug.
Đây cũng là câu trả lời cho nhược điểm #2 của CDN: bundler chỉ giữ code **thật sự dùng**.

## Vấn đề của Webpack: chi phí O(n)

> Chi phí mỗi lần build tỉ lệ với **kích thước cả dự án**, không tỉ lệ với **kích thước thay đổi**.

`--watch` có cache module nên rebuild nhanh hơn cold build, NHƯNG bước **seal bundle**
vẫn luôn đụng tới toàn bộ `n` module.

Số thực tế: cold start dự án lớn 30–90s; incremental rebuild 1–10s.
Nhân với 200–400 lần Ctrl+S mỗi ngày.

> Loại chi phí này không bao giờ lên báo cáo, nhưng ăn 20–30% thời gian của team.
> Senior nhận ra nó; junior chịu đựng nó.

## Cạm bẫy khái niệm: code splitting KHÔNG chữa được bệnh này

- **Code splitting** tối ưu thứ **user tải về** => `load performance`
- Bệnh ở trên là thứ **bạn chờ khi Ctrl+S** => `build performance`

Tách chunk chỉ chia `n` thành vài phần, không làm `n` nhỏ đi.
