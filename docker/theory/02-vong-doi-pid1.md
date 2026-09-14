# Bài 1.2 — Vòng đời container & vấn đề PID 1

## 0. PID 1 có HAI nhiệm vụ, không phải một

| | Nhiệm vụ của PID 1 | Nếu làm không xong |
|---|---|---|
| ① | **Nhận và xử lý signal** | `docker stop` không dừng nổi app → SIGKILL → mất dữ liệu |
| ② | **Thu dọn process mồ côi (reap zombie)** | Zombie tích tụ → cạn PID → container treo cứng |

Trên Linux thật, PID 1 là `systemd` — chương trình viết riêng để làm 2 việc đó.
Trong container, **PID 1 là app của bạn** — mà app của bạn không được viết để làm việc của `systemd`.

---

## 1. Shell form vs Exec form

```dockerfile
CMD java -jar app.jar              # SHELL form  (chuỗi)
CMD ["java", "-jar", "app.jar"]    # EXEC form   (mảng JSON)
```

Shell form được Docker âm thầm bọc lại:

```
CMD java -jar app.jar   ->   /bin/sh -c "java -jar app.jar"
```

| | Bảng process |
|---|---|
| Shell form | `PID 1  /bin/sh -c java -jar app.jar`<br>`PID 7  java -jar app.jar` |
| Exec form | `PID 1  java -jar app.jar` |

`docker stop` gửi SIGTERM **chỉ cho PID 1**. Với shell form:

1. SIGTERM → `/bin/sh`
2. `sh` **không chuyển tiếp** signal cho con
3. `java` không hề biết có ai yêu cầu nó dừng
4. Hết grace period (mặc định 10s) → **SIGKILL** → exit **137**

### Số đo thật (app Java có shutdown hook)

```
SHELL form   CMD java App          -> 10446 ms,  Exit=137,  hook KHÔNG chạy
EXEC form    CMD ["java", "App"]   ->  1415 ms,  Exit=143,  hook CHẠY ĐỦ
```

Log shell form dừng ngang giữa chừng, không một dòng dọn dẹp.

### Với Spring Boot

JVM chỉ chạy shutdown hook khi nhận SIGTERM/SIGINT. `SIGKILL` thì **không bao giờ**.
Spring Boot dựng toàn bộ vòng đời tắt máy trên shutdown hook, nên mất SIGTERM là mất hết:

```
✗ @PreDestroy
✗ graceful shutdown (chờ request đang xử lý xong)
✗ đóng HikariCP pool        -> Postgres treo connection tới lúc timeout
✗ deregister khỏi Eureka/Consul
✗ flush log, flush metric
✗ commit offset Kafka       -> xử lý lặp message sau khi restart
```

Triệu chứng ngoài đời: **mỗi lần deploy có một nhúm user thấy 502**, không ai hiểu vì sao.

---

## 2. Graceful shutdown cần HAI điều kiện

| | Điều kiện | Ai lo |
|---|---|---|
| ① | SIGTERM **đến đúng** process của app | `exec` / exec form |
| ② | Process **biết xử lý** SIGTERM | **Chính chương trình** |

> **`exec` không làm chương trình biết xử lý signal. Nó chỉ đảm bảo signal đến đúng chỗ.**

Bằng chứng — `exec` KHÔNG cứu được chương trình không có handler:

```
sh -c 'sleep 600'          -> 10366 ms, Exit=137
sh -c 'exec sleep 600'     -> 10445 ms, Exit=137     # giống hệt
```

Bằng chứng ngược — bỏ `exec` vẫn nhanh nếu CÓ handler:

```
sh -c 'trap "exit 143" TERM; sleep 600 & wait'   -> 363 ms, Exit=143
```

JVM/Node **có sẵn** handler → chúng chỉ thiếu ①, nên exec form là đủ.
`sleep` hay script shell không `trap` → thiếu ② → exec form vô dụng.

---

## 3. Bẫy biến môi trường của exec form

Exec form **không có shell**, nên **không ai** giãn biến:

```dockerfile
ENV APP_HOME=/opt/app
CMD ["java", "-jar", "$APP_HOME/app.jar"]     # ❌ java nhận đúng chuỗi "$APP_HOME/app.jar"
```

```
EXEC form   -> duong dan la: $APP_HOME/app.jar     # KHÔNG thay thế
SHELL form  -> duong dan la: /opt/app/app.jar      # có thay thế

docker run --rm img env | grep APP_HOME
  -> APP_HOME=/opt/app        # BIẾN VẪN CÓ trong container!
```

**Thiếu người phiên dịch, không phải thiếu dữ liệu.** `$` là cú pháp của shell;
kernel không biết `$` nghĩa là gì.

Sửa:

```dockerfile
CMD ["sh", "-c", "exec java -jar $APP_HOME/app.jar"]   # gọi shell có chủ đích
# hoặc tốt hơn — bỏ hẳn biến:
WORKDIR /opt/app
CMD ["java", "-jar", "app.jar"]
```

`exec` ở đây là bắt buộc: nó bảo shell **tự thay thế chính nó** bằng java →
java kế thừa PID 1, shell biến mất khỏi bảng process.

```
sh -c "java ..."          ->  PID 1 = sh,   PID 7 = java     ❌
sh -c "exec java ..."     ->  PID 1 = java, shell biến mất    ✅
```

---

## 4. Zombie process

Zombie **không phải lỗi** — nó là cơ chế bình thường của Unix. Khi process chết,
kernel giữ lại một mục (chứa exit code) cho **process cha** đọc bằng `wait()`.

- Cha gọi `wait()` → zombie được dọn (**reap**). Bình thường.
- Cha **không** gọi → zombie **nằm lại vĩnh viễn**.

```
1. app (PID 1) sinh process con chạy ffmpeg/git/script
2. process trung gian chết trước
3. con thành MỒ CÔI -> kernel giao cho PID 1 nhận nuôi
4. con chết -> thành zombie, chờ PID 1 gọi wait()
5. JVM chỉ reap CON RUỘT -> zombie ở lại mãi mãi
```

Mỗi zombie giữ một PID. `pid_max` mặc định 32768 (máy lab: 99999).

### Số đo thật — app Java sinh process mồ côi mỗi 0.2s

```
                  KHÔNG --init          CÓ --init
  sau  5s    ->     23 zombie             0 zombie
  sau 15s    ->     75 zombie             0 zombie
  sau 30s    ->    127 zombie             0 zombie
```

~5 zombie/giây → cạn 99999 PID sau ~5–6 giờ.

**Triệu chứng:** container vẫn `Up`, healthcheck vẫn xanh, log **không báo lỗi gì**,
nhưng app không tạo được thread/connection mới nữa. Treo cứng mà không crash.

### Sửa: `--init`

```bash
docker run --init my-app        # compose:  init: true
```

Docker chèn **tini** (~10KB) làm PID 1, làm đúng 2 việc app không làm:
reap zombie, và chuyển tiếp signal.

```
PID 1  /sbin/docker-init -- java -jar app.jar     <- tini
PID 7  java -jar app.jar
```

**Khi nào ĐỪNG dùng:** app không sinh process con → thêm tầng vô ích.
Và `--init` **không** cứu được shell form (tini forward cho `sh`, `sh` vẫn nuốt).
**Sửa `CMD` trước, `--init` sau.**

### 🔍 Không phải PID 1 nào cũng để lại zombie

Shell **vô tình** reap được, vì vòng lặp của nó liên tục gọi `waitpid(-1)` để chờ
lệnh foreground — lệnh gọi đó dọn luôn mọi con nuôi.

JVM/Node thì không: `process reaper thread` của JVM **chỉ theo dõi con ruột**.

> "PID 1 không reap zombie" đúng với **app runtime** (JVM, Node, Python) —
> tức là đúng với chính thứ bạn chạy trong production.

---

## 5. `CMD` vs `ENTRYPOINT`

Phân biệt bằng **khả năng ghi đè**:

| | Là gì | Khi `docker run img <lệnh>` |
|---|---|---|
| `CMD` | **Giá trị mặc định**, gợi ý | **Bị thay thế hoàn toàn** |
| `ENTRYPOINT` | **Cố định**, luôn chạy | Vẫn chạy; `<lệnh>` thành **tham số** |

```
ENTRYPOINT ["echo"]                CMD ["echo"]
  docker run img "xin chao"          docker run img "xin chao"
  ->  xin chao                       ->  xin chao
  docker run img ls                  docker run img ls
  ->  ls   (IN RA chữ "ls")          ->  chạy lệnh ls thật
```

Cùng ra `xin chao` ở ví dụ đầu nhưng **vì hai lý do khác hẳn nhau**.

### Dùng chung: ENTRYPOINT = chương trình, CMD = tham số mặc định

```dockerfile
ENTRYPOINT ["java", "-jar", "app.jar"]
CMD ["--spring.profiles.active=dev"]
```
```bash
docker run img                                 # profile dev
docker run img --spring.profiles.active=prod   # profile prod
```

Image trở thành **một chương trình có tham số** thay vì một hộp đen.

**Chọn cái nào:**
- Image chạy **đúng một app** → `ENTRYPOINT` (exec form)
- Image là **môi trường đa dụng** (`ubuntu`, `node`) → `CMD`

⚠️ Cả hai đều phải viết **exec form**.

---

## 6. Mẫu entrypoint script chuẩn production

```bash
#!/bin/sh
set -e

echo "dang cho database..."
until nc -z "$DB_HOST" 5432; do sleep 1; done

echo "chay migration..."
flyway migrate

exec java -jar /app/app.jar "$@"     # <- DÒNG QUAN TRỌNG NHẤT
```

```dockerfile
ENTRYPOINT ["/entrypoint.sh"]
CMD ["--spring.profiles.active=prod"]
```

- **`exec`** → java thay thế shell, kế thừa PID 1 → nhận được SIGTERM
- **`"$@"`** → chuyển tiếp tham số người dùng, giữ nguyên dấu cách trong chuỗi

Thiếu `exec` → shell vẫn là PID 1 → **quay lại đúng bug ở mục 1**,
dù `ENTRYPOINT` đã viết exec form.

---

## 7. Cần nhớ nguyên văn

1. **PID 1 có 2 việc: xử lý signal, và reap zombie.** App của bạn không được viết để làm cả hai.
2. **Shell form làm `/bin/sh` thành PID 1** → nuốt SIGTERM → SIGKILL sau 10s → mất graceful shutdown.
3. **Exec form là mặc định đúng.** Cần biến môi trường thì `sh -c "exec ..."` — đừng bỏ chữ `exec`.
4. **`exec` chỉ lo signal ĐẾN ĐÚNG CHỖ.** Chương trình vẫn phải tự biết xử lý.
5. **`--init` sửa zombie**, chỉ cần khi app sinh process con. Nó **không** cứu được shell form.
6. **`ENTRYPOINT` = chương trình cố định, `CMD` = tham số mặc định.**
7. **Grace period (10s) không liên quan gì tới tham số của lệnh trong container.**
