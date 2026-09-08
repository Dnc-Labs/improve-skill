# Đáp án & chấm bài 1.1

Bài làm: [Tra_loi.txt](Tra_loi.txt) · Kết quả: **11/15**

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Q11 | Q12 | Q13 | Q14 | Q15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | ✅ | ✅ | ❌ | ⚠️ | ✅ | ⚠️ | ✅ | ✅ | ⚠️ | ⚠️ | ❌ | ⚠️ | ✅ | ✅ | ⚠️ |

---

## Q3 — `--pid=host`

Mặc định Docker cấp cho mỗi container **một PID namespace mới**.
`--pid=host` = **đừng tạo namespace mới, dùng chung của host**.

Container thứ hai mất khả năng "bịt mắt" về process → thấy toàn bộ process host,
kể cả `sleep 600` của container `bt1`. Chứng minh 2 điều:

1. `sleep 600` **luôn nằm trên host** — chỉ cần bỏ kính bịt mắt là thấy.
2. Namespace **tắt được bằng một cờ** → container không phải "máy ảo".

**Khi nào ĐỪNG dùng:** phá vỡ cô lập hoàn toàn. Chỉ dùng cho công cụ debug
(`docker run --pid=host --privileged nicolaka/netshoot`). Không bao giờ cho app.

---

## Q4 — mẫu câu chung cho MỌI namespace

> Mặc định **tạo mới** → cô lập. `--<ns>=host` → **dùng chung** → hết cô lập.

`hostname` là dữ liệu nằm trong **UTS namespace**. `--uts=host` không tạo UTS namespace
mới → đọc chung ô nhớ với host → ra `docker-desktop`.

### hostname ≠ namespace (nhầm lẫn thường gặp)

| | **hostname** | **namespace** |
|---|---|---|
| Là gì | Một **chuỗi ký tự** — tên của máy | **Cơ chế cô lập** của kernel Linux |
| Tầng | Dữ liệu | Hạ tầng |
| Có mấy loại | Không có "loại" | 8: `pid` `mnt` `net` `uts` `ipc` `user` `cgroup` `time` |
| Quan hệ | hostname **được chứa trong** UTS namespace | UTS namespace **chứa** hostname + domainname |

**UTS** = *UNIX Time-sharing System* — tên lịch sử, không mô tả gì.
Cứ đọc là "namespace chứa hostname".

Namespace là **object thật của kernel, có ID** (inode number):

```bash
docker run --rm --privileged ubuntu:24.04 ls -l /proc/1/ns/
#   uts -> uts:[4026532382]
#   pid -> pid:[4026532384]
#   net -> net:[4026532386]
#   mnt, ipc, user, cgroup, time ...
```

Bằng chứng `--uts=host` **chỉ** dùng chung UTS, các namespace khác vẫn riêng:

| Chạy kiểu gì | uts ID | pid ID |
|---|---|---|
| Mượn hết của host | `4026532218` | `4026532289` |
| Container thường | `4026532382` (riêng) | `4026532384` (riêng) |
| `--uts=host` | **`4026532218`** ← trùng host | `4026532383` (vẫn riêng) |

Namespace **chọn từng cái một**, không phải bật/tắt cả gói.

### hostname là dữ liệu — đổi thoải mái, không ảnh hưởng cô lập

```
mặc định            -> 0a50b837b11e
--hostname may-chu  -> may-chu-cua-toi
tự đổi bên trong    -> doi-ten-roi
```

Đổi hostname **không** làm container bớt hay thêm cô lập. Nó chỉ là một cái nhãn.

---

## Q5 — hostname lấy từ đâu

Không random. Là **12 ký tự đầu của container ID**:

```
ID       : ff00ef29d28591226824276b179e30833c3bf0d2a3347affb7cd2d3bed0987b0
hostname : ff00ef29d285
```

Đổi được: `docker run --hostname api-1 ...` — rất hữu ích khi đọc log nhiều container.

---

## Q6 — container KHÔNG có "hệ điều hành"

Hệ điều hành = **kernel + userland**. Container chỉ có **userland**.

Nói chính xác: *Docker chạy một **process** dùng **bộ file userland của Ubuntu 24.04**,
trên **kernel Linux của VM WSL2**.*

Docker **không cài Ubuntu vào máy bạn** — image chỉ là chồng file nén trong đĩa ảo
của Docker Desktop. Gỡ Docker là bay sạch.

---

## Q8 — image chứa gì

| Image **CÓ** | Image **KHÔNG CÓ** |
|---|---|
| Filesystem userland (`/bin` `/lib` `/etc` `/usr`) | Kernel |
| Thư viện chia sẻ (`glibc` / `musl`) | Bootloader, BIOS |
| Binary app | Driver phần cứng |
| Metadata: `CMD` `ENV` `WORKDIR` `EXPOSE` | Init system (`systemd`) |

Vì thế `ubuntu:24.04` ~119MB, còn ISO Ubuntu thật ~5GB.

---

## Q9 — vì sao `memory.max` và `free` lệch nhau

- `memory.max` đọc `/sys/fs/cgroup/` → **cgroup của chính container** → số thật (100MB).
- `free` đọc `/proc/meminfo` → `/proc` **không** namespace hoá theo cgroup → của **host** (7822MB).

> Namespace giấu được **process, mạng, filesystem, hostname**.
> Namespace **KHÔNG** giấu được **thông số tài nguyên**.

---

## Q10 — bảng exit code

`0` = thành công · `1–125` = app tự trả về · `128+n` = **bị giết bởi signal n**

| Exit | Phép tính | Signal | Nghĩa |
|---|---|---|---|
| `137` | 128+9 | `SIGKILL` | Bị bắn hạ — không chặn được, không dọn dẹp được |
| `143` | 128+15 | `SIGTERM` | Được yêu cầu dừng, và **đã dừng tử tế** |
| `139` | 128+11 | `SIGSEGV` | Truy cập bộ nhớ sai — thường do native lib |
| `2` | — | — | App tự trả về (case C: `ls` không thấy file) |

⚠️ 137 là **hết RAM**, không phải hết dung lượng đĩa. Hết đĩa ra lỗi khác:
`No space left on device`.

---

## Q11 — Spring Boot chết không để lại log

```
docker run --memory=512m my-spring-app     # JVM Java 8u60, không đặt -Xmx
```

1. JVM hỏi "máy có bao nhiêu RAM?" → đọc `/proc/meminfo` → **7822MB**
2. Java 8 cũ đặt max heap = **¼ RAM** → tự cho phép dùng tới **~1955MB**
3. Nhưng cgroup chỉ cấp **512MB**
4. Heap phình dần, JVM vẫn tưởng "còn thoải mái"
5. Vượt 512MB → kernel bắn **`SIGKILL`** ngay

**Vì sao log trống trơn:** `SIGKILL` là signal **duy nhất không thể chặn**.
Kernel không hỏi ý, không cho chạy code, không cho flush buffer.
Process biến mất giữa một lệnh máy. JVM không kịp ghi log (còn trong buffer),
không kịp in stacktrace, không chạy shutdown hook, không ghi heap dump.

Triệu chứng: **app chết im, log dừng giữa chừng, KHÔNG có `OutOfMemoryError`**.
Chính vì không có `OutOfMemoryError` mà nhiều người tìm bug trong code hàng tuần.

**Nhận ra trong 5 giây:**

```powershell
docker inspect <ten> --format "{{.State.ExitCode}} {{.State.OOMKilled}}"
# 137 true -> chắc chắn hết RAM, đừng tìm bug trong code
```

Java 10+ bật `UseContainerSupport` mặc định (đọc cgroup thay vì `/proc`) → Java 21 an toàn.

---

## Q12 — bảng đầy đủ

| Case | Exit | OOMKilled | Ai giết | Vì sao |
|---|---|---|---|---|
| A | 137 | **true** | Kernel (OOM killer) | Vượt `--memory=100m` |
| B | 137 | false | Docker daemon | SIGTERM bị PID 1 phớt lờ → hết grace → SIGKILL |
| C | 2 | false | **Không ai** | `ls` tự thoát code 2 vì không thấy file |
| keycloak-dev | 143 | false | Docker / người dùng | SIGTERM, và app **có xử lý** → dừng tử tế |

**A và B đều 137 nhưng nguyên nhân khác hẳn.** `OOMKilled` là thứ phân biệt —
đừng chỉ nhìn exit code.

Case C dạy: **exit code ≠ 0 không có nghĩa "bị giết"**, có thể chỉ là app tự báo thất bại.

---

## 🔴 Case B — học viên đúng, mentor soạn sai đáp án

Đáp án soạn sẵn là 143. Thực tế đo được **137**.

```
docker run -d --name b1 ubuntu:24.04 sleep 600
docker stop -t 10 b1
  -> Exit=137, mất 10428 ms          # chờ hết grace rồi mới bị bắn

docker run -d --name b4 ubuntu:24.04 sh -c 'trap "exit 143" TERM; sleep 600 & wait'
docker stop b4
  -> Exit=143, mất 384 ms            # chết tử tế
```

Cùng lệnh `docker stop`, hai kết cục. Chuỗi sự kiện:

1. `docker stop` gửi **SIGTERM** — "dọn dẹp rồi thoát đi"
2. `sleep` **phớt lờ**
3. Docker chờ hết grace period
4. → **SIGKILL** → `137`

### Quy tắc kernel ít người biết

> Process mang **PID 1** trong một PID namespace được kernel **miễn trừ mọi signal
> mà nó không tự đăng ký handler**. Chỉ `SIGKILL` / `SIGSTOP` là không thể chặn.
>
> Process thường: SIGTERM không handler → kernel kết liễu.
> **PID 1: SIGTERM không handler → kernel VỨT BỎ signal.**

### Hậu quả thật với Spring Boot

```dockerfile
CMD java -jar app.jar          # dạng SHELL: PID 1 là /bin/sh, KHÔNG phải java
```

`sh` không chuyển tiếp SIGTERM cho tiến trình con → mỗi lần deploy:

- không chạy `@PreDestroy`, không graceful shutdown
- connection pool không đóng → Postgres treo connection tới lúc timeout
- request đang xử lý bị cắt giữa chừng → **user thấy 502**
- rolling update chậm thêm 10s **mỗi pod**

```dockerfile
CMD ["java", "-jar", "app.jar"]    # dạng EXEC: java LÀ PID 1, tự nhận SIGTERM
```

*Ghi chú môi trường:* máy này có `StopTimeout=1` (không phải 10 mặc định),
nên `docker stop` chỉ chờ 1 giây. Phải ép `-t 10` mới thấy rõ.

---

## Q15 — hai hướng xử lý `Exited (137)`

| | Hướng | Khi nào đúng |
|---|---|---|
| 1 | **Nâng `--memory`** | Khi đã **đo** và app thật sự cần chừng đó. Nếu chưa đo mà cứ nâng: rò rỉ vẫn còn, chỉ chết sau 3 ngày thay vì 3 giờ — và tốn tiền cloud thật |
| 2 | **Sửa để app dùng đúng lượng RAM được cấp** | `-XX:MaxRAMPercentage=75`, giới hạn thread pool / cache, tìm memory leak. **Sửa gốc** |

Câu tự chất vấn trước khi nâng RAM:

> *"Tôi có bằng chứng app cần thêm RAM, hay tôi chỉ đang mua thêm thời gian?"*

---

## Chỗ hổng lộ ra → quyết định bài tiếp theo

Các câu sai đều rơi vào **cùng một chủ đề**: container **chết** thế nào và **ai** giết nó.
→ **Bài 1.2 — Vòng đời container & vấn đề PID 1**
