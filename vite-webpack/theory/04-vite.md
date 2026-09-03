# 4. Vite

## Câu hỏi mà Vite trả lời

> **Có nhất thiết dev và production phải dùng chung một cách làm không?**

Webpack (2012) trả lời **CÓ** — và đúng ở thời điểm đó, vì trình duyệt **chưa có ESM**.
Không bundle thì không chạy được `import`. Bundle là **bắt buộc** ở cả hai môi trường.

Năm 2020 bối cảnh đã đổi. Evan You nhìn ra 2 điều:

**1. Mọi trình duyệt hiện đại đã hiểu `<script type="module">` từ 2017.**
Bundle không còn *bắt buộc*, chỉ còn là *tối ưu*.

**2. Hai môi trường có ràng buộc hoàn toàn khác nhau.**

| | Development | Production |
|---|---|---|
| Ai tải? | Chỉ mình bạn | Hàng nghìn user |
| Mạng | `localhost` — **~0ms** | 4G/3G — 50–300ms/request |
| Chạy bao nhiêu lần? | 1 lần, sửa cả nghìn lần | Build 1 lần, tải hàng triệu lần |
| Đắt nhất là gì? | **Thời gian BẠN chờ** | **Thời gian USER chờ** |

> **Waterfall là vấn đề của MẠNG. Trên localhost mạng không tồn tại.
> Vậy sao phải trả giá bundle để chữa một vấn đề không có ở đó?**

## Chiến lược kép

```
DEVELOPMENT -> KHÔNG bundle. Đưa thẳng ESM cho trình duyệt.
               Vite chỉ transform ĐÚNG file được yêu cầu, ĐÚNG lúc được yêu cầu.

PRODUCTION  -> Bundle đầy đủ bằng Rollup. Minify, tree-shake, code-split.
               Vì lúc này mạng thật sự tồn tại.
```

> Webpack: *"gói sẵn cả kho hàng, rồi mới mở cửa."*
> Vite: *"mở cửa ngay, ai hỏi món nào thì lấy món đó."*

Lúc khởi động, Vite **không đọc file source nào**. Nó dựng server rồi đợi.
Dự án 8.000 module nhưng trang đang mở chỉ dùng 300 => Vite chỉ đụng 300. Webpack đụng cả 8.000.

## BENCHMARK THẬT (đo trên máy, cùng dự án sinh tự động)

| Số module | **Webpack** (cold build) | **Vite** (dev server sẵn sàng) |
|---|---|---|
| 2.021 | 629 ms | 198 ms |
| 8.041 | **2.236 ms** (×3.6) | **170 ms** (×0.9 — *không đổi*) |

Module tăng **4×**, Webpack chậm **3.6×**, Vite **đứng yên**.

> Đây không phải "Vite viết tối ưu hơn". Đây là khác biệt **độ phức tạp thuật toán**:
> **Webpack là `O(n)`. Vite là `O(1)`.**

## Dependency pre-bundling — cách Vite giải bare specifier

Trình duyệt nhận được:
```js
import __vite__cjsImport1_dayjs from "/node_modules/.vite/deps/dayjs.js?v=5e269841";
```

Vite KHÔNG trỏ tới file gốc mà tạo **bản đã xử lý lại**, vì 2 lý do:

- **A. dayjs là CommonJS** (`module.exports`) — trình duyệt không hiểu.
  esbuild convert CJS => ESM. Tên xấu `__vite__cjsImport1_dayjs` là dấu vết phép chuyển đổi.
- **B. Waterfall.** `lodash-es` có **hơn 600 file**. Để nguyên = 600 request.
  Vite gom cả package thành 1 file trước.

**Sự bất đối xứng — đây là phần đẹp nhất của thiết kế:**

| | `node_modules` | Code của bạn (`src/`) |
|---|---|---|
| Đổi bao lâu 1 lần? | Vài tuần | **Vài giây** |
| Số module | Hàng nghìn | Ít hơn nhiều |
| Vite làm gì? | **Bundle sẵn**, cache vĩnh viễn (`?v=hash`) | **Không bundle**, `no-cache` |

> **Vite không phải "không bundle". Nó bundle ĐÚNG thứ đáng bundle — phần không thay đổi.**

Nguyên tắc này áp dụng khắp nơi: Docker layer caching, Maven dependency cache, CDN static assets.
**Tách phần ổn định khỏi phần hay đổi, rồi cache phần ổn định.**

## HMR: khác biệt KHÔNG phải "có / không có"

**Webpack CÓ HMR** — thậm chí là nơi phát minh ra nó (2015, trước Vite 5 năm).
`webpack --watch` (dùng ở step-03) chỉ build lại file, không có server, không có HMR;
muốn có phải cài `webpack-dev-server`.

| | Webpack + dev-server | Vite |
|---|---|---|
| Có HMR? | **Có** | Có |
| Sửa 1 file thì làm gì? | rebuild bundle => đụng cả `n` module | invalidate **đúng 1 module** |
| 500 module | ~200ms | ~30ms |
| 5.000 module | **~2–5s** | **~30ms** |

> **Khác biệt: HMR của Webpack là `O(n)`, của Vite là `O(1)`.**

Giá trị thực tế của HMR: giữ nguyên state. Form 10 ô, modal bước 3/5, dropdown đang mở,
vị trí scroll. Full reload => mất sạch. 50 lần/ngày × 20s thao tác lại ≈ **17 phút/ngày**,
chưa tính chi phí đứt mạch tư duy.

## Khác biệt thiết kế so với Webpack

### Entry point ngược nhau
| | Webpack | Vite |
|---|---|---|
| Entry | `app.js` | **`index.html`** |
| Thẻ `<script>` | plugin tự chèn | **bạn tự viết** |
| Quan hệ | JS là gốc, HTML là output | **HTML là gốc**, JS là nhánh |

Webpack: *"một chương trình JS, tiện thể kèm HTML"*.
Vite: *"một trang web, trong đó có JS"* — đúng cách trình duyệt vốn nhìn.

### Config gần như trống
> **Webpack = `configuration`. Vite = `convention over configuration`.**

Vite mặc định biết: entry là `index.html`, output là `dist/`, CSS/JSON/ảnh/TS xử lý sẵn
(không cần cài `css-loader`/`style-loader`). Chỉ config khi muốn **khác** mặc định.

Cái giá: khi cần một thứ **rất lạ**, Webpack cho nhiều quyền hơn.
Đây đúng là trade-off **Spring Boot vs Spring thuần**.

### Output khác nhau => hệ quả khác nhau
```html
<!-- Webpack -->  <script defer src="bundle.8ecc7b8b.js"></script>
<!-- Vite    -->  <script type="module" crossorigin src="/assets/index-DIfNGSAF.js"></script>
```
Vite dùng `type="module"` (**bắt buộc HTTP**) và absolute path `/assets/...`.
=> Bundle của Webpack mở bằng `file://` được; bundle của Vite thì **không**.

| | Webpack (prod) | Vite (prod) |
|---|---|---|
| JS bundle | 13.735 bytes | **9.220 bytes** |
| CSS | nhúng trong JS | **tách file riêng** |
| Thời gian build | ~1.800ms | **49ms** |

Vite tách CSS ra file riêng => trình duyệt tải song song với JS, tránh **FOUC**
(nhấp nháy không style — bệnh của `style-loader`).

## KHI NÀO ĐỪNG DÙNG VITE — 3 cái giá thật

**1. Dev và production chạy hai engine khác nhau.**
Dev = esbuild + ESM thô. Prod = Rollup + minify. Hai code path => có class bug **chỉ xuất hiện
trên production**. Webpack không có vấn đề này (cùng pipeline).
=> **Luôn chạy `vite build && vite preview` trước khi deploy.** Đừng chỉ tin `vite dev`.

**2. Lần load đầu của trang có thể chậm.** Trên localhost 3.000 request nhanh nhưng
không miễn phí; tab Network thành mớ hỗn độn.

**3. Hệ sinh thái Webpack vẫn sâu hơn.** 13 năm tuổi. Module Federation, các loader cũ,
tích hợp legacy — Vite chưa có tương đương. Dự án enterprise cũ hay vướng ở đây.
