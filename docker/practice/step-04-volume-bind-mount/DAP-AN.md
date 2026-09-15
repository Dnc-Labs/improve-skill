# Đáp án & chấm bài 1.4 — Volume & bind mount

Bài làm: [tra_loi.txt](tra_loi.txt) · Ngày chấm: 2026-09-15

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Q11 | Q12 | Q13 | Q14 | Q15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ⚠️ | ❌ | ⚠️ | ✅ | ✅ |

**11 câu đúng trọn vẹn.** Điểm cao nhất từ đầu khoá.

---

## 🔴 Q9 — học viên bắt được lỗi của mentor (lần thứ 3)

Học viên viết:

> *"Nhưng tôi thấy có 1 vấn đề đó là node:22-slim này chúng ta đâu có build đâu nhỉ,
> bạn có đang nhầm images nào không"*

**Đúng.** Ví dụ trong bài giảng tự mâu thuẫn. Kiểm chứng:

```
$ docker run --rm node:22-slim sh -c 'ls /app'
  ls: cannot access '/app': No such file or directory
```

`node:22-slim` là base image chính thức — nó **không có** `/app`, càng không có
`node_modules` của app bạn. Nên lỗi `Cannot find module 'express'` trong ví dụ đó
đến từ **chưa từng cài gì cả**, không phải từ hiện tượng che khuất.

### Demo ĐÚNG — phải dùng image đã build sẵn `node_modules`

```
B) lab:dung, KHÔNG mount
   $ docker run --rm lab:dung node -e "require('express')"
   -> CHAY DUOC - tim thay express

C) lab:dung + BIND MOUNT đè lên /app          <-- hiện tượng che khuất
   $ docker run --rm -v "$PWD:/app" lab:dung node -e "require('express')"
   -> Error: Cannot find module 'express'

D) thêm volume vô danh đắp lên node_modules   <-- cách sửa
   $ docker run --rm -v "$PWD:/app" -v /app/node_modules lab:dung node -e "require('express')"
   -> CHAY DUOC - node_modules duoc cuu
```

Ba dòng lệnh, ba kết quả khác nhau, chỉ khác nhau ở phần mount.
**Đây mới là chứng minh của hiện tượng che khuất.**

Phần chẩn đoán của học viên thì **đúng**:

> *"đang bind mount thư mục hiện tại nên sẽ ghi lên trên những file có sẵn khi build image
> nên node_modules không thể truy cập được"*

Hai cách sửa học viên nêu cũng đúng hướng (volume đắp lên, hoặc đảm bảo `node_modules`
có thật trong thư mục mount).

---

## Q1 ✅ · Q2 ✅ · Q3 ✅

Cả ba đều chuẩn. Q2 nắm đúng điểm khó: `Mountpoint` nằm trong **VM Linux của WSL2**,
không mở được bằng File Explorer.

## Q4 ✅ — đúng, chỉnh một chữ

Học viên viết *"sẽ ghi đè nội dung file của container"*. Chính xác hơn: **không có
việc ghi đè hay sao chép nào cả**.

> Bind mount bảo kernel: *"khi container nhìn vào `/usr/share/nginx/html`,
> cho nó nhìn thẳng vào thư mục kia trên host"*.
> **Một thư mục, hai lối vào.** Không phải hai bản sao được đồng bộ.

Đó là lý do sửa file là thấy ngay — không có gì phải đồng bộ.

## Q5 ✅ · Q6 ✅ · Q7 ✅ · Q8 ✅

Q8 mô tả đúng sự bất đối xứng — câu cốt lõi của bài.

---

## Q10 ⚠️ — 2/5 sai, 1 câu đáng bàn

| Tình huống | Học viên | Đáp án | |
|---|---|---|---|
| a) Postgres production | volume | **volume** | ✅ |
| b) React hot reload | bind mount | **bind mount** | ✅ |
| c) `nginx.conf` từ repo hạ tầng | volume | **bind mount** | ❌ |
| d) Cache tạm, mất cũng được, cần nhanh | bind mount | **tmpfs** | ❌ |
| e) Upload của user trên server thật | bind mount | **volume** | ⚠️ |

### (c) `nginx.conf` — phải là bind mount

Lý do học viên đưa ra — *"file này ít thay đổi, không sợ bị mất"* — là suy nghĩ về
**độ bền dữ liệu**. Nhưng câu hỏi ở đây là **ai sở hữu file**.

`nginx.conf` nằm trong **repo git của bạn**. Nó được review, được version, được deploy
cùng code. Bạn sở hữu nó → **bind mount** (và thêm `:ro`).

Nếu để volume: file nằm trong VM Linux, không thấy trong git, sửa phải `docker exec`,
và đồng nghiệp clone repo về sẽ **không có config**. Bạn vừa biến một file cấu hình
thành dữ liệu ẩn.

> Config từ repo → **bind mount `:ro`**. Đây chính là cách bạn đã làm ở buổi nginx.

### (d) Cache tạm — đây là chỗ `tmpfs` tồn tại

Đề đã gài đủ ba từ khoá: *"tạm"*, *"mất cũng không sao"*, *"cần nhanh"* → **tmpfs**.

```powershell
docker run --tmpfs /tmp/cache:size=256m my-app
```

tmpfs nằm **trong RAM**, không chạm đĩa. Nhanh nhất trong ba loại, và **tự biến mất**
khi container dừng — đúng thứ bạn muốn cho cache.

Bind mount cho cache là lựa chọn tệ nhất trong ba: chậm nhất (nhất là trên Windows),
lại còn để lại rác trên máy.

*Công dụng thật khác của tmpfs:* chứa secret đã giải mã. Nó **không bao giờ chạm đĩa**
nên không bị đọc lại sau khi container chết.

### (e) Upload của user — volume, và câu trả lời thật còn xa hơn

Lý do học viên nêu — *"kiểm soát được những gì user upload"* — không liên quan tới
lựa chọn mount. Kiểm soát nội dung upload là việc của **application code**
(kiểm tra MIME type, kích thước, quét virus), không phải của Docker.

Đây là **dữ liệu production do user tạo ra** → cùng nhóm với (a) → **volume**,
vì cùng hai lý do: quyền file và `fsync`.

> ⚠️ Nhưng câu trả lời thật ngoài đời: **cả hai đều sai nếu bạn có nhiều hơn một server.**
> Volume nằm trên **một máy** — scale lên 2 container ở 2 node là user upload ở node A
> rồi không tải về được ở node B. Upload thật sự thuộc về **object storage** (S3, MinIO).
> Volume chỉ đủ cho single-node.

---

## Q11 ⚠️ — đủ hai lý do, nhưng lý do 1 chưa đúng chỗ

Học viên viết: *"Postgres không ghi được vào file bên ngoài"*.

Không phải "không ghi được ra ngoài" — bind mount vốn để ghi ra ngoài. Vấn đề là **UID**:

```
Postgres trong container chạy bằng UID 999
Thư mục trên host thuộc UID 1000 (tài khoản của bạn)
-> 999 không có quyền ghi vào thư mục của 1000
-> container chết ngay lúc khởi động (hoặc tệ hơn: chạy được nhưng file sai chủ sở hữu)
```

Volume tránh được vì **Docker tự đặt quyền đúng** khi tạo volume.

Lý do 2 (fsync / file locking) học viên chép đúng nguyên văn từ bài giảng.

---

## Q12 ❌ — số đo sai, cần chạy lại

Học viên báo `0.9 / 0.06 = 15 lần`. Con số `0.06s` **không thể đúng**.

Vì riêng **chi phí khởi động container** đã là ~0.66s:

```
$ docker run --rm -v <bind mount> ubuntu ls /d      # chỉ ls, không ghi gì
  659 ms
```

Không có phép đo nào chạy hết một container mà xong trong 60ms. Nhiều khả năng
biến `$P` chưa được đặt (mở PowerShell mới), làm lệnh lỗi ngay và `Measure-Command`
đo đúng thời gian... báo lỗi.

Số đo thật trên máy này:

```
VOLUME     (trong VM Linux)  :   832 ms   /   728 ms (lần 2)
BIND MOUNT (ổ đĩa Windows)   :  5908 ms
```

**Nhưng con số 7× vẫn còn nói nhẹ đi.** Trừ chi phí khởi động (~660ms) ra:

| | Thời gian ghi thật 2000 file |
|---|---|
| Volume | 832 − 660 ≈ **~170 ms** |
| Bind mount | 5908 − 660 ≈ **~5250 ms** |

→ Tốc độ I/O thật chênh **khoảng 30 lần**, không phải 7.

Phần **giải thích** của học viên thì đúng hoàn toàn: volume nằm ngay trong WSL,
bind mount phải qua một bước trung gian (lớp dịch 9p/virtiofs giữa VM Linux và Windows).

> Bài học phụ về cách đo: **luôn đo cả "chi phí nền"** rồi trừ ra.
> Nếu không, mọi phép đo Docker đều bị 0.6 giây khởi động làm loãng.

---

## Q13 ⚠️ — kết luận đúng, một nửa lý do sai

*"Nên để ở volume, để nó nhanh hơn"* — **đúng**.

*"và không phải lo bind mount có thể ghi đè"* — chỗ này lẫn. Bind mount không
"ghi đè" gì cả; nó **che khuất** (Q7, Q8). Và với `node_modules` thì che khuất chính là
vấn đề — nhưng cách nói "ghi đè" gợi ý một cơ chế không tồn tại.

Lý do thứ hai đúng phải là:

> `node_modules` build **trong Linux container** khác với build **trên Windows** —
> native module (`bcrypt`, `sharp`, `esbuild`) biên dịch theo đúng OS và kiến trúc CPU.
> Bind mount `node_modules` từ Windows vào container Linux thì binary **sai nền tảng**.

Cùng lý do đó áp cho `.m2` và `target/` của Maven.

---

## Q14 ✅ — đúng, bổ sung số thật và thủ phạm

Trên máy này: **10 volume, trong đó 4 cái tên hex 64 ký tự**.

Chỉnh một chi tiết: **không phải cứ chạy container là sinh volume vô danh**.
Nó chỉ sinh ra khi **image có khai báo `VOLUME`** trong Dockerfile mà bạn không đặt tên.

Thủ phạm trên máy bạn:

```
$ docker image inspect confluentinc/cp-kafka:7.8.0 --format '{{json .Config.Volumes}}'
  {"/etc/kafka/secrets":{}, "/var/lib/kafka/data":{}}
```

Kafka khai báo 2 volume → 3 container kafka đang chạy → đó là nguồn của mấy volume hex kia.

## Q15 ✅

Đúng cả hai vế. Bổ sung một chi tiết đáng sợ:

> `dangling` chỉ có nghĩa là **không container nào đang dùng** — chứ không phải "vô dụng".
> Database production vừa dừng để bảo trì **cũng là dangling**.

Quy tắc: luôn `docker volume ls -f dangling=true` để **xem** trước, rồi mới quyết định.

---

## Nhận xét chung

**11/15 đúng trọn vẹn — cao nhất từ đầu khoá.** Q1–Q9 không có chỗ nào phải sửa về cơ chế.

Ba câu chưa tròn có chung một dạng: **chọn đúng kết luận nhưng lý do đến từ trực giác
chứ không từ cơ chế** (Q11 "không ghi được ra ngoài", Q13 "sợ ghi đè",
Q10c "ít thay đổi nên không sợ mất"). Kết luận đúng mà lý do sai thì gặp tình huống
hơi khác một chút là chọn sai.

**Điểm sáng lớn nhất:** Q9 — học viên bắt được lỗi trong ví dụ của mentor, **lần thứ ba**
(sau case B bài 1.1 và phép thử `sleep` bài 1.2). Và lần này là tự đọc ví dụ rồi phát hiện
mâu thuẫn logic, không cần chạy lệnh nào.

**Q12 là câu đáng rút kinh nghiệm nhất** — không phải vì sai kiến thức, mà vì
**số đo vô lý mà không bị nghi ngờ**. 0.06 giây cho một lần chạy container là điều
không thể. Phản xạ cần có: *"con số này có hợp lý không?"* trước khi dùng nó để kết luận.
