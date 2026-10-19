# Đáp án & chấm bài 1.6 — Dockerfile & bộ đồ nghề vận hành

Bài làm: [tra_loi.txt](tra_loi.txt) · Ngày chấm: 2026-10-01

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Q11 | Q12 | Q13 | Q14 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | ✅ | ✅ | ⚠️ | ✅ | ⚠️ | ✅ | ➖ | ⚠️ | ⚠️ | ✅ | ➖ | ➖ | ⚠️ | 🔴 |

Q15–Q24 chưa làm — đáp án ghi đầy đủ bên dưới.

---

## Q1 ✅ · Q2 ✅ · Q4 ✅ · Q6 ✅ · Q10 ✅

---

## Q3 ⚠️ — mô tả hiện tượng, chưa trả lời câu hỏi

Câu hỏi: *app nên ghi log ra đâu?* → **stdout/stderr**.

Ba lý do (học viên mới nêu một):

1. `docker logs`, Kubernetes, Datadog, CloudWatch **không đọc được** file trong container *(đã nêu)*
2. File log nằm trong **layer ghi** → **chết theo container** (bài 1.3)
3. **Không ai xoay vòng nó** → phình đến hết đĩa

Với Spring Boot: đừng cấu hình `logging.file.name`. Mặc định Logback đã ghi ra console.

---

## Q5 ⚠️ — vế đầu đúng, vế sau sai

> *"Bị treo, bởi vì chúng ta đang cat ra một đầu ghi của pipe"* — **đúng**
>
> *"trong khi container này không ghi gì trong lúc chạy"* — **sai**

nginx **có** ghi — chính `docker logs` ở Q6 chứng minh:

```
$ docker logs ng1
  172.17.0.1 - - [...] "GET / HTTP/1.1" 200 896 "-" "curl/8.19.0"
```

Nó treo **không phải vì rỗng**, mà vì không thể đọc từ **đầu ghi** của một pipe —
dù pipe đó có dữ liệu hay không.

---

## Q7 ➖ — vì sao image nginx cố tình symlink

nginx được viết để ghi log ra **file** (chuẩn của server truyền thống).
Image chính thức không muốn sửa code nginx, nên dùng mẹo filesystem:
biến file log thành symlink tới stdout/stderr.

Nginx **tưởng** nó đang ghi file; thực chất log chảy thẳng vào ống của Docker.

> **Đây là mẫu chuẩn để container hoá app cũ quen ghi log ra file.**
> Khi bạn gặp một app không chịu log ra stdout, đây là cách sửa mà không đụng vào code nó.

---

## Q8 ⚠️ — quan sát đúng, giải thích ngược

Học viên viết: *"biến đầu thuộc bash sh, còn biến thứ 2 thuộc phạm vi PID 1"*.

Chính xác phải là:

| | Nằm ở đâu | `exec` thấy? |
|---|---|---|
| `-e LOI_CHAO=...` | **Cấu hình container** (Docker giữ) → Docker gắn vào **mọi** process nó tạo, kể cả process của `exec` | ✅ |
| `export CHI_CO_PID1=...` | **Bộ nhớ riêng của process PID 1** — không ai ngoài nó biết | ❌ |

Không phải chuyện "thuộc shell nào" — mà là **Docker giữ một bản** so với
**process tự tạo trong RAM của mình**.

---

## Q9 ⚠️ — lỗi đúng, công cụ thay thế sai

Lỗi: `container ... is not running` ✅

Nhưng `docker ps` chỉ **liệt kê**, không khám nghiệm được. Container đã chết thì dùng:

- **`docker logs`** — vẫn đọc được sau khi container chết
- **`docker inspect`** — `ExitCode`, `OOMKilled`, `State.Error`, `RestartCount`

---

## Q11 ➖ · Q12 ➖ — ba cách xem process khi không có `ps`

| Cách | Cần gì trong container | Chạy ở đâu |
|---|---|---|
| `docker exec demo cat /proc/1/cmdline` | **Không cần gì** — `/proc` là của kernel, luôn có | trong container |
| `docker top demo` | **Không cần gì cả** | **từ ngoài**, trên daemon |
| `docker run --rm --pid=container:demo alpine ps -eo pid,args` | Không cần gì | container phụ |

```
① node src/index.js
② root 2388 ... node src/index.js
③ PID 1  node src/index.js
```

**Q12:** cờ **`--pid=`**, đúng cờ gặp ở **bài 1.1**.
Ở đó là `--pid=host` (mượn PID namespace của host); ở đây là `--pid=container:demo` —
**chui vào PID namespace của container khác**.

> **Kỹ thuật sidecar debug:** mang bộ đồ nghề của mình vào mà không cài gì vào image
> production. Ngoài đời dùng `nicolaka/netshoot`.

---

## Q13 ⚠️ — mới giải thích 2/4 dòng

| Dòng | Vì sao viết thế |
|---|---|
| `COPY package.json .` **trước** `RUN npm install` | Dependency **ổn định**, đặt dưới → sửa code không phá cache của `npm install` *(bài 1.3)* ✅ học viên nêu |
| `COPY src ./src` **sau** `RUN npm install` | Code **hay đổi**, đặt trên → chỉ layer này chạy lại *(bài 1.3)* ✅ học viên nêu |
| `EXPOSE 3000` | **Chỉ là tài liệu**, KHÔNG mở cổng. Phải có `-p` mới vào được *(bài 1.5)* ❌ thiếu |
| `CMD ["node", "src/index.js"]` dạng mảng | **Exec form** → app LÀ PID 1 → nhận được SIGTERM → graceful shutdown *(bài 1.2)* ❌ thiếu |

---

## 🔴 Q14 — ĐỀ CỦA MENTOR SAI (lần thứ 5)

Câu hỏi: *"Nếu xoá dòng `node_modules` khỏi `.dockerignore`, **hai** chuyện xấu nào xảy ra?"*

Học viên trả lời: *"node_modules vào image làm image nặng"* — đáp án sách giáo khoa,
**nhưng với Dockerfile này thì không đúng**. Và tệ hơn: **câu hỏi không có đáp án đúng nào.**

Dockerfile này **không có** `COPY . .`:

```dockerfile
COPY package.json .
RUN npm install --omit=dev
COPY src ./src
```

Kiểm chứng — tạo `node_modules` giả 40MB rồi build hai lần:

```
CÓ    .dockerignore : transferring context: 88B    -> image 330MB
KHÔNG .dockerignore : transferring context: 88B    -> image 330MB
                                            ^^^^ GIỐNG HỆT

$ docker run --rm lab:khong ls /app
  package-lock.json  package.json  src        <- node_modules KHÔNG lọt vào
```

**Xoá dòng đó không gây hậu quả gì.** Vì **BuildKit chỉ gửi những file mà Dockerfile
thực sự tham chiếu**.

### Vậy số đo ở bài 1.3 sai? Không — nhưng cần nói chính xác hơn

```
Dockerfile dùng  COPY . .
  KHÔNG .dockerignore : transferring context: 41.95MB  (2.7s)
  CÓ    .dockerignore : transferring context:    163B

Dockerfile dùng  COPY package.json .  +  COPY src ./src
  KHÔNG .dockerignore : transferring context: 88B
  CÓ    .dockerignore : transferring context: 88B
```

> **Quy tắc đúng:** `.dockerignore` quan trọng khi bạn `COPY . .`.
> Nếu Dockerfile chỉ COPY đúng đường dẫn cần, BuildKit đã tự lọc rồi.
>
> **Nhưng vẫn nên giữ `.dockerignore`** — như lớp bảo hiểm. Ngày nào đó ai đó
> thêm `COPY . .`, nó cứu bạn khỏi việc đẩy `.git` và `.env` vào image.

---

## Q15 ➖

```
docker stop demo  ->  464 ms,  Exit=0
```

## Q16 ➖ — bẫy: vì sao không phải 143

`src/index.js` có:

```javascript
process.on('SIGTERM', () => {
  server.close(() => { log('Da dong. Thoat tu te.'); process.exit(0); });
});                                                   //  ^^^^^^^^^^^^^^ app TỰ CHỌN 0
```

> **`143` chỉ là giá trị MẶC ĐỊNH khi process bị SIGTERM giết mà không tự xử lý.**
> App có handler và tự gọi `exit(0)` → exit code là **0**, vì **app quyết định**,
> không phải kernel.

Suy ra: **`Exit=0` sau `docker stop` là dấu hiệu TỐT NHẤT** — app đã nhận tín hiệu,
dọn dẹp xong, tự tuyên bố thành công.

## Q17 ➖

```
[08:56:13.903Z] Nhan SIGTERM — dang dong server...
[08:56:13.904Z] Da dong. Thoat tu te.
```

| | Thời gian | Exit | Dọn dẹp |
|---|---|---|---|
| Bài 1.2 — shell form | 10 446 ms | 137 | **không một dòng** |
| Bài 1.6 — exec form | **464 ms** | **0** | **đủ** |

---

## Q18 ➖ · Q19 ➖ — `Path=docker-entrypoint.sh` nhưng PID 1 là `node`

Không mâu thuẫn. Dòng cuối script của image `node` chính thức:

```sh
#!/bin/sh
set -e
if [ "${1#-}" != "${1}" ] || [ -z "$(command -v "${1}")" ] ...; then
  set -- node "$@"
fi

exec "$@"          # <- DÒNG CUỐI
```

Shell chạy trước xử lý vài thứ, rồi **tự thay thế chính nó** bằng `node`, trao lại PID 1.

> **Q19:** Image `node` chính thức, do team Docker maintain, kết thúc entrypoint bằng
> đúng mẫu `exec "$@"` của bài 1.2. Đó không phải lý thuyết hàn lâm — đó là cách
> mọi image nghiêm túc được viết.

---

## Q20 ➖ — `docker system df` trên máy học viên (2026-10-01)

| Loại | TOTAL | SIZE | RECLAIMABLE |
|---|---|---|---|
| Images | 16 | 7.913GB | 182.9MB (2%) |
| Containers | 11 | 173MB | **173MB (100%)** |
| Local Volumes | 11 | 5.189GB | 3.687MB (0%) |
| Build Cache | 87 | 869.6MB | **554.7MB** |

## Q21 ➖ — Build Cache là gì

Các layer trung gian BuildKit lưu để build lần sau nhanh (bài 1.3).

> **`docker images` KHÔNG hiện nó** — nên đây là nguồn rác bị bỏ quên phổ biến nhất.
> Trên máy này: **869MB**, thu hồi được 554MB.

## Q22 ➖ — bảng prune (đọc từ `--help`)

| Lệnh | Xoá | **KHÔNG** xoá |
|---|---|---|
| `docker system prune` | container đã dừng, network không dùng, **dangling image**, build cache | image có tag, **mọi volume** |
| `docker system prune -a` | thêm: **mọi image không container nào dùng** (kể cả có tag) | volume |
| `docker volume prune` | **chỉ volume VÔ DANH** không dùng | volume **có tên** |
| `docker volume prune -a` | **cả volume có tên** không dùng | — |

## Q23 ➖ — nguy hiểm nhất: `docker volume prune -a`

Container xoá thì `docker run` lại là có; image xoá thì `pull` lại.
**Volume xoá là mất dữ liệu vĩnh viễn, không hoàn tác được.**

Và "unused" chỉ nghĩa là **không container nào đang chạy** —
database vừa dừng để bảo trì cũng tính.

## Q24 ➖ — thứ tự an toàn → nguy hiểm

```
1. docker system df            <- XEM trước, không xoá gì
2. docker builder prune        <- an toàn nhất, chỉ mất tốc độ build   (554MB)
3. docker container prune      <- an toàn, container đã dừng           (173MB)
4. docker image prune          <- chỉ dangling image
5. docker system prune -a      <- phải pull lại image, chậm nhưng không mất data
```

**Sẽ không gõ:** `docker volume prune -a`, và không gõ bất kỳ `prune` nào trên
production theo phản xạ.

---

## Nhận xét chung

**Nắm chắc:** `docker logs` đọc gì, symlink của nginx, `exec` kế thừa gì,
vì sao image slim thiếu công cụ.

**Chỗ lệch đều là thiếu vế sau của câu hỏi** (Q3, Q9, Q13), không phải hiểu sai cơ chế —
giống hệt nhận xét ở bài 1.5. Đọc kỹ đề là hết.

**Q14 là lần thứ 5 đề của mentor có vấn đề**, và nghiêm trọng nhất trong 5 lần vì
câu hỏi không có đáp án đúng nào. Nhưng nó dẫn ra một quy tắc tinh hơn thứ dạy ở bài 1.3,
đã sửa vào [theory/03](../../theory/03-image-layer.md) và [theory/06](../../theory/06-dockerfile-toolbox.md).
