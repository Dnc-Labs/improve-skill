# Bài 1.4 — Volume & Bind mount

> Mọi số liệu và đoạn lệnh trong file này đã được **chạy thật** trên máy học viên
> (Windows 11 + Docker Desktop + WSL2) trước khi viết.

## 0. Vấn đề từ bài 1.3

Dữ liệu ghi vào container **chết theo container**, và `docker rm` còn **hoàn tác cả
những gì đã xoá**. Bốn nhu cầu mà layer ghi bó tay:

```
✗ Postgres sống qua docker rm         ✗ sửa code trên máy -> container thấy ngay
✗ log giữ lại sau khi container chết   ✗ 2 container đọc chung một thư mục
```

Giải pháp: **chọc một lỗ xuyên qua lớp layer**, nối thẳng ra ngoài.

---

## 1. Ba loại mount

```
     ┌──────────── container ────────────┐
     │  /app       <- layer ghi (mất khi rm)
     │  /data      <---- VOLUME      -> /var/lib/docker/volumes/...  (Docker quản lý)
     │  /src       <---- BIND MOUNT  -> C:\Users\...\project         (bạn quản lý)
     │  /tmp/cache <---- TMPFS       -> RAM                          (không chạm đĩa)
     └───────────────────────────────────┘
```

| | **Volume** | **Bind mount** | **tmpfs** |
|---|---|---|---|
| Ai quản lý | **Docker** | **Bạn** | Kernel |
| Nằm ở đâu | `/var/lib/docker/volumes/` | Đường dẫn bạn chỉ định | **RAM** |
| Cú pháp | `-v ten:/trong` | `-v C:\duong\dan:/trong` | `--tmpfs /trong` |
| Sống sau `rm` | ✅ | ✅ (file của bạn mà) | ❌ |
| Tốc độ trên Windows | **Nhanh** | **Chậm** (mục 5) | Nhanh nhất |

> **Phân biệt bằng câu hỏi "ai sở hữu thư mục đó?"**
> Docker sở hữu → **volume**. Bạn sở hữu → **bind mount**.

---

## 2. Volume — cho DỮ LIỆU

```
$ docker run -d --name v1 -v dulieu:/data ubuntu sleep 300
$ docker exec v1 sh -c 'echo "du lieu quan trong" > /data/file.txt'
$ docker rm -f v1

$ docker run -d --name v2 -v dulieu:/data ubuntu sleep 300
$ docker exec v2 cat /data/file.txt
  du lieu quan trong          <- container MỚI đọc được dữ liệu container CŨ
```

```
$ docker volume inspect dulieu
  Mountpoint: /var/lib/docker/volumes/dulieu/_data
```

⚠️ Đường dẫn đó **không mở được bằng File Explorer**. Nó nằm trong **VM Linux của WSL2**,
không phải ổ C. Bạn chỉ chạm tới được qua Docker.

**Vòng đời volume tách hoàn toàn khỏi container.** `docker rm` không đụng tới volume —
vừa là tính năng (dữ liệu an toàn), vừa là nguồn rác (mục 7).

---

## 3. Bind mount — cho CODE, cho CONFIG

```powershell
docker run -d -p 8080:80 -v "$PWD\web:/usr/share/nginx/html:ro" nginx:alpine
```

Sửa `web/index.html` → **F5 là thấy ngay**. Không build lại, không restart.

Vì bind mount **không sao chép gì cả**:

> Nó bảo kernel: *"khi container nhìn vào `/usr/share/nginx/html`,
> cho nó nhìn thẳng vào thư mục kia trên host"*.
> **Một thư mục, hai lối vào** — không phải hai bản sao được đồng bộ.

**`:ro`** = read-only. Dùng cho mọi thứ container không cần sửa: config, static file,
certificate. Chặn cả tai nạn lẫn container bị chiếm quyền.

```
$ docker exec web sh -c 'echo test > /usr/share/nginx/html/moi.txt'
  can't create ...: Read-only file system
```

> **Bind mount và volume KHÔNG nằm trong layer ghi** → `docker diff` **không** hiện
> những gì bạn ghi vào đó. Đó là bằng chứng chúng thật sự nằm ngoài container.

---

## 4. 🔴 Bẫy lớn nhất — mount CHE KHUẤT file của image

Image `lab:dung` có sẵn `/app`:

```
$ docker run --rm lab:dung ls /app
  node_modules   package-lock.json   package.json   src
```

Mount một thư mục **rỗng** vào đúng chỗ đó:

```
$ docker run --rm -v /tmp/trong:/app lab:dung ls -la /app
  total 4
  drwxr-xr-x 2 root root   40 .
  drwxr-xr-x 1 root root 4096 ..
                        <- TRỐNG RỖNG. node_modules biến mất.
```

Mount **không gộp** nội dung — nó **đè lên**, như dán tờ giấy trắng che kín trang sách.
File của image vẫn còn nguyên bên dưới, chỉ là không ai nhìn thấy.

### Bất đối xứng giữa volume rỗng và bind mount rỗng

```
$ docker run --rm -v vol_trong:/app lab:dung ls /app     # VOLUME rỗng
  node_modules   package-lock.json   package.json   src  # ĐƯỢC ĐỔ ĐẦY từ image!

$ docker run --rm -v /tmp/trong:/app lab:dung ls /app    # BIND MOUNT rỗng
  (0 file)                                               # che sạch
```

| | Volume **rỗng** | Bind mount **rỗng** |
|---|---|---|
| Lần đầu mount | Docker **chép nội dung từ image vào volume** | **Không chép gì**, che sạch |
| Lần sau | Dùng nội dung đã có trong volume | Như trên |

Chỉ xảy ra khi volume **thật sự rỗng**. Có dữ liệu rồi thì Docker không đụng vào.

### Hệ quả: lỗi kinh điển khi dev bằng Docker

⚠️ Ví dụ phải dùng image **đã build sẵn `node_modules`** (như `lab:dung`).
Base image `node:22-slim` **không có** `/app`, nên không dùng để minh hoạ được:

```
$ docker run --rm node:22-slim sh -c 'ls /app'
  ls: cannot access '/app': No such file or directory
```

Ba lệnh, ba kết quả, chỉ khác phần mount:

```
B) KHÔNG mount
   $ docker run --rm lab:dung node -e "require('express')"
   -> CHAY DUOC

C) BIND MOUNT đè lên /app                     <- hiện tượng che khuất
   $ docker run --rm -v "$PWD:/app" lab:dung node -e "require('express')"
   -> Error: Cannot find module 'express'

D) thêm volume vô danh đắp lên node_modules   <- cách sửa
   $ docker run --rm -v "$PWD:/app" -v /app/node_modules lab:dung node -e "require('express')"
   -> CHAY DUOC
```

**Hai cách sửa:**

```powershell
# Cách 1 — mount lồng nhau: volume vô danh "đắp" lên node_modules
docker run -v "${PWD}:/app" -v /app/node_modules lab:dung ...
#   /app              <- bind mount (code của bạn)
#   /app/node_modules <- volume, giữ nguyên nội dung từ image (ưu tiên cao hơn)

# Cách 2 — npm install trên host trước, để node_modules tồn tại thật
npm install
docker run -v "${PWD}:/app" lab:dung ...
```

Cách 1 phổ biến hơn: `node_modules` build trong Linux container **khác** với build
trên Windows — native module (`bcrypt`, `sharp`, `esbuild`) biên dịch theo đúng OS
và kiến trúc CPU. Cùng lý do áp cho `.m2` và `target/` của Maven.

> 💡 Đây chính là **lỗ hổng số 1 từ buổi nginx** — *"sửa file mà web không đổi,
> hoá ra container mount thư mục khác"*. Không phải Docker cache.
> Là mount nhầm đường dẫn, và thư mục mount đè lên đã che mất nội dung đúng.

---

## 5. Tốc độ trên Windows

Ghi 2000 file nhỏ:

```
VOLUME     (trong VM Linux)  :   832 ms  /  728 ms (lần 2)
BIND MOUNT (ổ đĩa Windows)   :  5908 ms
```

⚠️ Con số 7× **nói nhẹ đi**. Chi phí khởi động container đo riêng là ~660 ms:

```
$ docker run --rm -v <bind mount> ubuntu ls /d     # chỉ ls, không ghi
  659 ms
```

Trừ ra:

| | Thời gian ghi thật |
|---|---|
| Volume | 832 − 660 ≈ **~170 ms** |
| Bind mount | 5908 − 660 ≈ **~5250 ms** |

→ I/O thật chênh **khoảng 30 lần**.

**Vì sao:** container chạy trong VM Linux (WSL2). Volume nằm **ngay trong VM** — ghi thẳng
vào ext4. Bind mount vào ổ C phải qua lớp dịch **9p/virtiofs** giữa VM Linux và Windows —
mỗi file là một chuyến đi qua biên giới hai hệ điều hành.

> Bài học về cách đo: **luôn đo cả "chi phí nền" rồi trừ ra.**
> Nếu không, 0.6 giây khởi động sẽ làm loãng mọi phép đo Docker.

**Quy tắc dev trên Windows:**

| Thứ gì | Để ở đâu | Vì sao |
|---|---|---|
| Source code (vài trăm file, sửa tay) | **Bind mount** | Cần sửa là thấy ngay, ít file |
| `node_modules` (~30 000 file) | **Volume** | Không sửa tay, rất nhiều file, sai nền tảng |
| `.m2` / `target/` của Maven | **Volume** | Như trên |
| Dữ liệu database | **Volume** | Tốc độ + tính đúng đắn (mục 6) |

Trên macOS chậm tương tự. Trên **Linux thì bind mount không chậm gì cả** — không VM,
không lớp dịch. Đồng nghiệp dùng Linux sẽ không hiểu bạn đang nói gì.

---

## 6. Khi nào ĐỪNG dùng bind mount

**Đừng dùng cho dữ liệu database trên production.** Hai lý do khác nhau:

1. **Quyền file (UID).**
   ```
   Postgres trong container chạy bằng UID 999
   Thư mục trên host thuộc UID 1000 (tài khoản của bạn)
   -> 999 không có quyền ghi vào thư mục của 1000
   -> container chết lúc khởi động, hoặc chạy được nhưng file sai chủ sở hữu
   ```
   Volume tránh được vì Docker **tự đặt quyền đúng** khi tạo volume.

2. **Đặc tính filesystem.** Database phụ thuộc `fsync` và file locking hoạt động đúng.
   Qua lớp dịch của Docker Desktop (hoặc NFS, hoặc ổ mạng) những thứ này
   **không đảm bảo** → hỏng dữ liệu âm thầm.

**Cũng đừng dùng bind mount khi** đường dẫn host khác nhau giữa các máy
(`C:\Users\Cuong\...` vs `/home/an/...`) — compose file sẽ không chạy được ở máy khác.

### Chọn cái nào — bảng tra

| Tình huống | Chọn | Vì sao |
|---|---|---|
| Dữ liệu Postgres production | **volume** | UID + `fsync` |
| Sửa code React, hot reload | **bind mount** | Sửa là thấy ngay |
| `nginx.conf` từ repo hạ tầng | **bind mount `:ro`** | File thuộc **repo git của bạn** — cần version, review, deploy cùng code |
| Cache tạm, mất cũng được, cần nhanh | **tmpfs** | Trong RAM, nhanh nhất, tự biến mất |
| Upload của user trên server thật | **volume** (single-node) | Dữ liệu production do user tạo |

⚠️ Với upload: **volume chỉ đủ cho single-node.** Scale lên 2 node thì user upload ở
node A không tải về được ở node B. Upload thật sự thuộc về **object storage** (S3, MinIO).

*Công dụng khác của tmpfs:* chứa secret đã giải mã — **không bao giờ chạm đĩa**
nên không đọc lại được sau khi container chết.

---

## 7. Rác volume — và vì sao `prune` đáng sợ

```
$ docker volume ls
  local  0be18e5e402ef7a8de2bc3c304593b76ef33c69419ea4b234da2cbe60c370b21
  local  56ed055232af6639b43ad141ce007385488a2a59106986b7c0a145062c01982d
```

Đó là **volume vô danh (anonymous volume)**. Chúng **không** sinh ra mỗi khi chạy container —
chỉ khi **image khai báo `VOLUME`** trong Dockerfile mà bạn không đặt tên lúc `docker run`:

```
$ docker image inspect confluentinc/cp-kafka:7.8.0 --format '{{json .Config.Volumes}}'
  {"/etc/kafka/secrets":{}, "/var/lib/kafka/data":{}}
```

Mỗi lần `docker run` là một volume mới. Xoá container **không** xoá chúng.

```powershell
docker volume ls -f dangling=true    # volume không container nào dùng
docker volume prune                  # CHỈ xoá volume VÔ DANH không dùng
docker volume prune -a               # xoá cả volume CÓ TÊN không dùng  <- nguy hiểm hơn nhiều
```

⚠️ **`docker volume prune` nguy hiểm hơn `docker container prune` rất nhiều.**

Container xoá đi thì `docker run` lại là có. **Volume xoá đi là mất dữ liệu vĩnh viễn.**
Và `dangling` chỉ có nghĩa là *không container nào đang dùng* — database production
vừa dừng để bảo trì **cũng là dangling**.

⚠️ **Đính chính (2026-09-16, kiểm lại trên Docker 29.5.2):** `docker volume prune` **không**
xoá mọi volume không dùng như bản đầu của bài này nói. Mặc định nó **chỉ xoá volume VÔ DANH**;
volume **CÓ TÊN** (thứ bạn tự đặt tên cho database) chỉ bị xoá khi thêm cờ `-a`.

```
$ docker volume prune --help
  -a, --all    Remove all unused volumes, not just anonymous ones
```

Đó là thay đổi so với Docker đời cũ — tài liệu và bài blog trên mạng phần lớn còn viết theo
hành vi cũ. **Nhưng đừng dựa vào đó để chủ quan:** `docker volume prune -a` vẫn xoá sạch
volume database của bạn, và nhiều script dọn dẹp CI viết sẵn cờ `-a`.

> Quy tắc: luôn `docker volume ls -f dangling=true` để **XEM** trước, rồi mới quyết định.
> Đừng bao giờ gõ `docker volume prune` trên production theo phản xạ.

---

## 8. Cần nhớ nguyên văn

1. **Volume = Docker sở hữu. Bind mount = bạn sở hữu.** Câu phân biệt duy nhất cần nhớ.
2. **Mount ĐÈ LÊN, không gộp.** File của image bị che khuất, vẫn còn nguyên bên dưới.
3. **Bất đối xứng:** volume rỗng được **đổ đầy từ image**; bind mount rỗng thì **che sạch**.
4. **Bind mount và volume không nằm trong layer ghi** → `docker diff` không thấy chúng.
5. **Bind mount trên Windows chậm ~30 lần** (sau khi trừ chi phí khởi động).
   `node_modules`/`.m2` để volume, source code để bind mount.
6. **Dữ liệu database luôn dùng volume** — vì UID và vì `fsync`.
7. **`docker volume prune` xoá vĩnh viễn.** Mặc định chỉ xoá volume **vô danh**;
   `-a` mới xoá cả volume **có tên**. Xem bằng `-f dangling=true` trước.
