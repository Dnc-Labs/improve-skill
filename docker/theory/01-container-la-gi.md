# Bài 1.1 — Container thực sự là gì

## 0. Vấn đề có trước Docker

Bạn viết app Spring Boot chạy ngon trên máy. Gửi cho đồng nghiệp → hỏng.
Deploy lên server → hỏng. Lý do luôn nằm ở **môi trường**:

| Thứ khác nhau | Hậu quả thật |
|---|---|
| Java 21 vs Java 17 | `class file has wrong version` |
| glibc trên Ubuntu vs musl trên Alpine | native lib không load được |
| Thiếu `libfreetype` | app crash lúc render PDF |
| `TZ` khác | dữ liệu lệch 7 tiếng |
| Port 8080 đang bị chiếm | app không start |

Câu nói kinh điển: *"Trên máy tôi chạy được mà."*

Có **hai** cách sửa gốc rễ:

1. **Máy ảo (VM)** — gói cả hệ điều hành. Giải quyết được, nhưng **nặng**: mỗi VM
   một kernel riêng, boot mất phút, chiếm GB RAM.
2. **Container** — gói **app + toàn bộ thư viện userland nó cần**, nhưng
   **dùng chung kernel** với máy host.

Docker là cách #2.

---

## 1. Định nghĩa một câu

> **Container là một process bình thường chạy trên kernel của máy host,
> bị "bịt mắt" (namespace) và "bóp cổ" (cgroup) để tưởng rằng nó đang ở một máy riêng.**

Nó **KHÔNG** phải máy ảo. Không có kernel riêng. Không boot. Không BIOS.

### Chứng minh — cùng một process, hai PID khác nhau

```bash
docker run -d --name proof ubuntu:24.04 sleep 300

# nhìn TỪ BÊN TRONG container:
docker exec proof ps -ef
#   UID   PID  PPID  CMD
#   root    1     0  sleep 300        <-- nó tưởng nó là PID 1

# nhìn TỪ HOST (mượn PID namespace của host):
docker run --rm --pid=host ubuntu:24.04 ps -ef | grep "sleep 300"
#   root  15607 15584  sleep 300      <-- thực tế nó chỉ là PID 15607
```

**Cùng một process. Bên trong tưởng mình là PID 1, bên ngoài chỉ là PID 15607
trong hàng chục process khác.** Đó là toàn bộ ảo giác mà container tạo ra.

### Chứng minh — không có kernel riêng

```bash
docker run --rm ubuntu:24.04 uname -r
#   6.6.114.1-microsoft-standard-WSL2

wsl -d docker-desktop uname -r
#   6.6.114.1-microsoft-standard-WSL2     <-- Y HỆT
```

Image tên là `ubuntu` nhưng **không có kernel Ubuntu nào được chạy**.
Image `ubuntu:24.04` chỉ chứa **phần userland** của Ubuntu: `/bin`, `/lib`, `/etc`, `apt`...
Kernel vẫn là kernel của host.

**Hệ quả sống còn:** container Linux **không chạy được** trên kernel Windows.
Trên Windows/macOS, Docker Desktop lặng lẽ dựng một **máy ảo Linux** (WSL2 / HyperKit),
rồi chạy container bên trong đó. Bạn vẫn đang dùng VM — chỉ là **một** VM cho **tất cả**
container, thay vì một VM mỗi app.

---

## 2. Ba công nghệ tạo nên container

Docker **không phát minh** ra container. Nó đóng gói 3 tính năng có sẵn của kernel Linux
thành một trải nghiệm dễ dùng.

### ① Namespace — "bịt mắt": thấy cái gì

Namespace giới hạn process **nhìn thấy** được những gì.

| Namespace | Cô lập cái gì | Bằng chứng |
|---|---|---|
| `pid` | Danh sách process | Trong container chỉ thấy process của chính nó, đánh số từ 1 |
| `mnt` | Cây thư mục | `ls /` ra rootfs của image, không phải của host |
| `net` | Card mạng, IP, port | Container có IP riêng, `localhost` riêng |
| `uts` | Hostname | `hostname` ra `b39fc26ce716`, host là `docker-desktop` |
| `ipc` | Shared memory | Không đọc được shared memory của process khác |
| `user` | Bảng user/UID | `root` trong container ≠ `root` ngoài host (nếu bật user ns) |

Cách kiểm chứng: **tắt** namespace đi thì ảo giác biến mất.

```bash
docker run --rm ubuntu:24.04 hostname            # b39fc26ce716  (uts ns riêng)
docker run --rm --uts=host ubuntu:24.04 hostname # docker-desktop (mượn của host)

docker run --rm ubuntu:24.04 ps -ef              # 2 dòng
docker run --rm --pid=host ubuntu:24.04 ps -ef   # 26 dòng - thấy cả host
```

> Namespace là **thứ có thể tắt**. Đó là bằng chứng rõ nhất rằng container
> không phải một "máy" — nó chỉ là process được cấu hình khác đi.

### ② cgroup — "bóp cổ": dùng được bao nhiêu

cgroup (control group) giới hạn **tài nguyên**: CPU, RAM, I/O, số process.

```bash
docker run --rm --memory=100m ubuntu:24.04 cat /sys/fs/cgroup/memory.max
#   104857600      <-- đúng 100MB

# xin 200MB trong container bị giới hạn 100MB:
docker run --rm --memory=100m --shm-size=300m ubuntu:24.04 \
  dd if=/dev/zero of=/dev/shm/x bs=1M count=200
#   exit code = 137
```

**Exit code 137 = 128 + 9 = bị `SIGKILL`.** Đây là **OOM-Kill** — kernel giết process
vì vượt hạn mức. Không có log lỗi trong app, không stacktrace. App chỉ đơn giản biến mất.

> Thấy container `Exited (137)` → gần như luôn là **hết RAM**, không phải bug code.

### ③ BẪY LỚN NHẤT của cgroup — công cụ cũ không biết nó bị giới hạn

```bash
docker run --rm --memory=100m ubuntu:24.04 free -m
#                total    used    free
#   Mem:          7822    5604     477     <-- BÁO 7822MB!
```

Container bị giới hạn **100MB** nhưng `free` vẫn báo **7822MB** — vì `free` đọc
`/proc/meminfo`, mà `/proc` **không bị namespace hoá theo cgroup**.

Đây là nguồn gốc của một lớp bug kinh điển:

- **JVM đời cũ (Java ≤ 8u131)** thấy 7822MB → tự đặt heap ≈ 1955MB (1/4 RAM)
  → vượt limit 100MB → **OOM-Kill, không stacktrace**, container chết im lặng.
- **Node.js** `os.totalmem()` cũng báo sai.
- `nproc` báo số CPU của host, không phải `--cpus` bạn cấp → thread pool sai kích thước.

Từ **Java 10+** JVM bật `UseContainerSupport` mặc định: nó đọc **cgroup** thay vì `/proc`.
Java 21 của bạn **an toàn** — nhưng phải biết vì sao mới cấu hình đúng
(`-XX:MaxRAMPercentage` thay cho `-Xmx` cứng). Buổi 2 sẽ làm.

### ④ Union filesystem — image nhiều tầng xếp chồng
Để bài 1.3 mổ kỹ.

---

## 3. VM vs Container — bảng đối chiếu thật

| | Máy ảo (VM) | Container |
|---|---|---|
| Kernel | Riêng, mỗi VM một cái | **Dùng chung** với host |
| Khởi động | 30s – vài phút (boot OS) | **Mili giây** (chỉ là `fork`+`exec`) |
| Dung lượng | GB (cả OS) | MB (chỉ userland + app) |
| Cô lập | Bằng **phần cứng ảo** — rất mạnh | Bằng **kernel** — yếu hơn |
| Chạy OS khác? | Có (Windows trên Linux) | **Không** (Linux container cần kernel Linux) |
| Kernel panic | Chết 1 VM | **Chết cả host và mọi container** |

**Khi nào ĐỪNG dùng container:**
- Cần chạy **hệ điều hành khác** kernel (Windows app trên host Linux).
- Cần **cô lập bảo mật mức cao nhất** — chạy code không tin cậy của người lạ
  (multi-tenant thật sự). Kernel dùng chung ⇒ lỗ hổng kernel = thoát container.
  Giải pháp: gVisor, Kata Containers, Firecracker (VM siêu nhẹ).
- Cần **kernel module / kernel version riêng** cho từng app.
- App **stateful nặng, cần I/O đĩa cực cao** — có thể chạy, nhưng lợi ích ít
  mà rủi ro mất dữ liệu do cấu hình volume sai thì nhiều.

---

## 4. Ba từ dễ nhầm

| Từ | Là cái gì | So sánh |
|---|---|---|
| **Dockerfile** | File text ghi **công thức** | Công thức nấu ăn |
| **Image** | Kết quả build — **bất biến**, chỉ đọc | Món đã nấu, đông lạnh |
| **Container** | **Một lần chạy** của image | Suất ăn được hâm ra để ăn |

Từ 1 image tạo được **n** container. Xoá container không đụng tới image.

---

## 5. Cần nhớ nguyên văn

1. **Container = process trên kernel host + namespace + cgroup.** Không phải máy ảo.
2. **Kernel dùng chung.** Nên container Linux không chạy trên kernel Windows —
   Docker Desktop lén dựng VM Linux cho bạn.
3. **Namespace = thấy gì. cgroup = dùng được bao nhiêu.**
4. **Namespace có thể tắt** (`--pid=host`) → bằng chứng container không phải "máy".
5. **`Exited (137)` = OOM-Kill**, gần như luôn là thiếu RAM.
6. **`free` / `nproc` trong container NÓI DỐI** — chúng đọc `/proc` của host.
   Công cụ nào không đọc cgroup thì công cụ đó tính sai tài nguyên.
