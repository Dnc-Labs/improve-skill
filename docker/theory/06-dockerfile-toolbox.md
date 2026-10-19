# Bài 1.6 — Dockerfile đầu tiên & bộ đồ nghề vận hành

> Mọi lệnh trong file này đã được **chạy thật** trên máy học viên trước khi viết.

Bài cuối của buổi 1. Hai phần: **cách nhìn vào bên trong container khi có sự cố**,
và **gói mọi thứ đã học thành một Dockerfile đúng**.

---

## 0. Nền tảng: stdout / stderr là gì

Mỗi process khi sinh ra được hệ điều hành cấp sẵn **3 "ống"**, đánh số 0, 1, 2.

| Số | Tên | Chiều | Dùng để |
|---|---|---|---|
| **0** | `stdin` | đọc **vào** | nhận dữ liệu |
| **1** | `stdout` | ghi **ra** | output bình thường |
| **2** | `stderr` | ghi **ra** | lỗi, cảnh báo |

```
$ docker exec fd1 ls -l /proc/1/fd/
  0 -> /dev/null          <- stdin: không ai gõ vào (chạy -d)
  1 -> pipe:[15679]       <- stdout: một cái ống
  2 -> pipe:[15680]       <- stderr: một ống KHÁC
```

**Đầu bên kia của hai ống đó do Docker cầm.** Docker ghi mọi thứ chảy qua vào một file JSON
trên host. `docker logs` chỉ là đọc lại file đó.

Trong Java: `System.out.println()` → ống 1, `System.err.println()` → ống 2.

Docker giữ nguyên sự tách biệt:

```
$ docker logs so1                     ->  ra STDOUT
                                          ra STDERR
$ docker logs so1 2>/dev/null         ->  ra STDOUT       (chỉ ống 1)
$ docker logs so1 2>&1 >/dev/null     ->  ra STDERR       (chỉ ống 2)
```

### Docker ghi lại CÁI ỐNG, không phải "PID 1"

Process con **thừa kế ống của cha**:

```
$ docker run -d --name ch1 alpine sh -c '
    echo "[PID 1] toi la PID 1";
    sh -c "echo \"[CON]   toi la process CON\"";
    sleep 300'
$ docker exec ch1 sh -c 'echo "[EXEC]  chay bang docker exec"'
  [EXEC]  chay bang docker exec        <- in ra terminal CỦA BẠN

$ docker logs ch1
  [PID 1] toi la PID 1                 <- có
  [CON]   toi la process CON           <- CÓ, dù không phải PID 1
                                       <- [EXEC] KHÔNG có
```

Soi số hiệu ống:

```
PID 1  [sh -c sleep 300 & wait]  stdout -> pipe:[10625]
PID 7  [sleep 300]               stdout -> pipe:[10625]    <- CÙNG ống với cha
PID 8  [process của docker exec] stdout -> pipe:[2859]     <- ống KHÁC
```

| Process | Hiện trong `docker logs`? |
|---|---|
| PID 1 | ✅ |
| Con/cháu của PID 1 (**thừa kế** ống) | ✅ |
| Process của `docker exec` (ống **riêng**) | ❌ |

> **Ống stdout thì thừa kế. Tín hiệu thì không.**
> Một câu giải thích được cả hai hiện tượng — và giải thích vì sao bug shell form ở bài 1.2
> **khó phát hiện**: log Spring Boot vẫn hiện đầy đủ (con thừa kế ống của `sh`),
> chỉ có SIGTERM là không tới nơi.

---

## 1. `docker logs` đọc stdout/stderr, KHÔNG đọc file

```
$ docker run -d --name lg1 alpine sh -c 'i=0; while true; do i=$((i+1));
    echo "ra STDOUT $i"; echo "ra FILE $i" >> /var/log/app.log; sleep 1; done'

$ docker logs lg1                      $ docker exec lg1 cat /var/log/app.log
  ra STDOUT 1                            ra FILE 1
  ra STDOUT 2                            ra FILE 2
```

App ghi **cả hai** chỗ. `docker logs` chỉ thấy một.

> **`docker logs` không phải công cụ đọc file. Nó là ống dẫn stdout/stderr của PID 1.**

**Quy tắc: log ra `stdout`/`stderr`. Đừng ghi ra file.** Ba lý do:

1. `docker logs`, Kubernetes, Datadog, CloudWatch **không đọc được** file trong container
2. File log nằm trong **layer ghi** → chết theo container (bài 1.3)
3. **Không ai xoay vòng nó** → phình đến hết đĩa

Với Spring Boot: đừng cấu hình `logging.file.name`. Mặc định Logback đã ghi ra console.

---

## 2. 🔴 Lỗ hổng số 2 từ buổi nginx

Học viên từng ghi: *"`docker exec cat /var/log/nginx/access.log` ra **rỗng**"*.

```
$ docker exec ng1 ls -la /var/log/nginx/
  lrwxrwxrwx  access.log -> /dev/stdout
  lrwxrwxrwx  error.log  -> /dev/stderr
```

**Chúng không phải file.** Chúng là **symlink trỏ vào stdout/stderr**.

Và kết quả còn thú vị hơn "rỗng":

```
$ docker exec ng1 cat /var/log/nginx/access.log
  --> TREO, không trả về gì (phải Ctrl+C)

$ docker logs ng1
  172.17.0.1 - - [...] "GET / HTTP/1.1" 200 896 "-" "curl/8.19.0"
```

**Vì sao treo:** `/dev/stdout` là **đầu GHI** của pipe. `cat` mở nó để **đọc**,
không có dữ liệu nào chảy ngược lại → chờ mãi mãi.
**Không phải file rỗng; là đọc nhầm đầu ống.**

**Vì sao image nginx cố tình làm vậy:** nginx được viết để ghi log ra file (chuẩn của server
truyền thống). Image chính thức không sửa code nginx, mà dùng mẹo filesystem — nginx tưởng
đang ghi file, thực chất log chảy thẳng vào ống của Docker.
**Đây là mẫu chuẩn để container hoá app cũ quen ghi log ra file.**

> **Đúng lệnh:** `docker logs <ten>`. Không bao giờ `docker exec cat` một file log.

---

## 3. `docker exec` kế thừa gì

```
$ docker run -d --name e1 -e LOI_CHAO=xinchao alpine \
      sh -c 'export CHI_CO_PID1=abc; sleep 300'

$ docker exec e1 sh -c 'echo $LOI_CHAO'      ->  xinchao        <- THẤY
$ docker exec e1 sh -c 'echo $CHI_CO_PID1'   ->  (rỗng)         <- KHÔNG THẤY

$ docker stop e1 && docker exec e1 echo hi
  Error response from daemon: container ... is not running
```

| | Nằm ở đâu | `exec` thấy? |
|---|---|---|
| `-e VAR=...` / `ENV` trong image | **Cấu hình container** — Docker gắn vào **mọi** process nó tạo | ✅ |
| Biến do PID 1 tự `export` | **Bộ nhớ riêng của process đó** | ❌ |
| Container đã dừng | — | ❌ `exec` cần process đang sống |

**Hay gây chẩn đoán sai:** `exec` vào thấy thiếu biến → kết luận "app không nhận được config".
Sai — app có thể đã nhận đủ; `exec` chỉ không thấy thứ app tự tạo lúc runtime.

**Container đã chết dùng gì?** `docker logs` (vẫn đọc được sau khi chết) và `docker inspect`.
`docker ps` chỉ *liệt kê*, không khám nghiệm được.

---

## 4. Khi image không có công cụ debug

```
$ docker exec demo ps -eo pid,args
  OCI runtime exec failed: exec: "ps": executable file not found in $PATH
```

Image `slim`/`alpine`/`distroless` bị cắt công cụ để nhỏ và ít lỗ hổng bảo mật.

| Cách | Cần gì trong container | Chạy ở đâu |
|---|---|---|
| `docker exec demo cat /proc/1/cmdline` | **Không cần gì** — `/proc` là của kernel | trong container |
| `docker top demo` | **Không cần gì cả** | **từ ngoài**, trên daemon |
| `docker run --rm --pid=container:demo alpine ps -eo pid,args` | Không cần gì | container phụ |

```
① node src/index.js
② root 2388 ... node src/index.js
③ PID 1  node src/index.js
```

Cách ③ là **kỹ thuật sidecar debug**, dùng lại đúng cờ của **bài 1.1**:
`--pid=host` mượn PID namespace của host; `--pid=container:<tên>` **chui vào PID namespace
của container khác**. Bạn mang bộ đồ nghề của mình vào mà không cài gì vào image production.

> Ngoài đời dùng `nicolaka/netshoot` — có sẵn `ps`, `curl`, `dig`, `tcpdump`, `netstat`.

---

## 5. `docker inspect` — nguồn sự thật duy nhất

```
docker inspect <ten> --format '{{.State.ExitCode}} {{.State.OOMKilled}}'      # bài 1.1
docker inspect <ten> --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
docker inspect <ten> --format '{{.Config.Cmd}} (Path={{.Path}})'
docker inspect <ten> --format '{{len .Mounts}} mount'
docker inspect <ten> --format '{{.RestartCount}}'
docker inspect <ten> --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}(khong co healthcheck){{end}}'
```

### Log Docker mặc định KHÔNG xoay vòng

```
$ docker inspect ng1 --format '{{.HostConfig.LogConfig.Type}}'    ->  json-file
$ docker inspect ng1 --format '{{.HostConfig.LogConfig.Config}}'  ->  (RỖNG)
$ docker inspect ng1 --format '{{.LogPath}}'
  /var/lib/docker/containers/47bfefbf.../47bfefbf...-json.log
```

`Config` rỗng = **không giới hạn kích thước**. Service nói nhiều, chạy vài tháng →
file log vài chục GB, đầy đĩa, và không ai nghĩ tới vì `docker images` không hiện.

```
docker run --log-opt max-size=10m --log-opt max-file=3 ...
```

---

## 6. Dockerfile tham chiếu — gói lại bài 1.2 → 1.5

```dockerfile
FROM node:22-slim

WORKDIR /app

# ỔN ĐỊNH đặt dưới — dependency đổi vài tuần một lần      (bài 1.3)
COPY package.json .
RUN npm install --omit=dev

# HAY ĐỔI đặt trên — code đổi vài phút một lần            (bài 1.3)
COPY src ./src

# EXPOSE chỉ là TÀI LIỆU, không mở cổng                   (bài 1.5)
EXPOSE 3000

# EXEC form — app LÀ PID 1, tự nhận SIGTERM               (bài 1.2)
CMD ["node", "src/index.js"]
```

Đo thật:

```
$ docker exec demo cat /proc/1/cmdline
  node src/index.js                      <- app LÀ PID 1 ✓

$ docker stop demo
  464 ms,  Exit=0

$ docker logs demo
  [08:56:13.903Z] Nhan SIGTERM — dang dong server...
  [08:56:13.904Z] Da dong. Thoat tu te.      <- graceful shutdown chạy ĐỦ ✓
```

So với bài 1.2 shell form: **10 446 ms, exit 137, không một dòng dọn dẹp**.

### ⚠️ Vì sao Exit=0 chứ không phải 143?

```javascript
process.on('SIGTERM', () => {
  server.close(() => { log('Da dong. Thoat tu te.'); process.exit(0); });
});                                                   //  ^^^^^^^^^^^^^^ app TỰ CHỌN 0
```

> **`143` chỉ là giá trị MẶC ĐỊNH khi process bị SIGTERM giết mà không tự xử lý.**
> App có handler và tự gọi `exit(0)` → exit code là **0**, vì **app quyết định**.

Suy ra: `Exit=0` sau `docker stop` là dấu hiệu **tốt nhất** — app đã nhận tín hiệu,
dọn dẹp xong, và tự tuyên bố thành công.

---

## 7. ⚠️ Đính chính bài 1.3 — `.dockerignore` quan trọng khi nào

Bài 1.3 đo được `62.93MB → 82B` khi thêm `.dockerignore`. Số đó **đúng**, nhưng
chỉ đúng cho Dockerfile dùng `COPY . .`. Kiểm lại cả hai trường hợp:

```
Dockerfile dùng  COPY . .
  KHÔNG .dockerignore : transferring context: 41.95MB  (2.7s)
  CÓ    .dockerignore : transferring context:    163B

Dockerfile dùng  COPY package.json .  +  COPY src ./src
  KHÔNG .dockerignore : transferring context: 88B
  CÓ    .dockerignore : transferring context: 88B        <- GIỐNG HỆT
```

Và `node_modules` giả 40MB **không hề lọt vào image** ở trường hợp sau:

```
$ docker run --rm lab:khong ls /app
  package-lock.json  package.json  src
```

> **BuildKit chỉ gửi những file mà Dockerfile thực sự tham chiếu.**
> `.dockerignore` quan trọng khi bạn `COPY . .`. Nếu Dockerfile chỉ COPY đúng
> đường dẫn cần, BuildKit đã tự lọc rồi.
>
> **Nhưng vẫn nên giữ `.dockerignore`** — như lớp bảo hiểm. Ngày nào đó ai đó
> thêm `COPY . .`, nó cứu bạn khỏi việc đẩy `.git` và `.env` vào image.

---

## 8. Một phát hiện đẹp

```
$ docker inspect demo --format '{{.Config.Cmd}} (Path={{.Path}})'
  [node src/index.js] (Path=docker-entrypoint.sh)
```

`Path` là `docker-entrypoint.sh` nhưng `/proc/1/cmdline` ra `node src/index.js`?
Mở script của image `node` chính thức:

```sh
#!/bin/sh
set -e
if [ "${1#-}" != "${1}" ] || [ -z "$(command -v "${1}")" ] ...; then
  set -- node "$@"
fi

exec "$@"          # <- DÒNG CUỐI
```

**`exec "$@"`** — đúng mẫu bài 1.2. Shell chạy trước xử lý vài thứ, rồi **tự thay thế
chính nó** bằng `node`, trao lại PID 1.

> Image `node` chính thức, do team Docker maintain, kết thúc entrypoint bằng đúng dòng đó.
> Mẫu đó không phải lý thuyết hàn lâm — đó là cách mọi image nghiêm túc được viết.

---

## 9. Dọn rác

```
$ docker system df
TYPE            TOTAL     ACTIVE    SIZE       RECLAIMABLE
Images          16        7         7.913GB    182.9MB (2%)
Containers      11        0         173MB      173MB (100%)
Local Volumes   11        7         5.189GB    3.687MB (0%)
Build Cache     87        0         869.6MB    554.7MB
```

**`Build Cache` không hiện trong `docker images`** — nguồn rác bị bỏ quên phổ biến nhất.
Đây là các layer trung gian BuildKit lưu để build lần sau nhanh (bài 1.3).

### Bảng prune — đọc từ `--help`, đừng đoán

| Lệnh | Xoá | **KHÔNG** xoá |
|---|---|---|
| `docker system prune` | container đã dừng, network không dùng, **dangling image**, build cache | image có tag, **mọi volume** |
| `docker system prune -a` | thêm: **mọi image không container nào dùng** (kể cả có tag) | volume |
| `docker volume prune` | **chỉ volume VÔ DANH** không dùng | volume **có tên** |
| `docker volume prune -a` | **cả volume có tên** không dùng | — |

**Nguy hiểm nhất: `docker volume prune -a`.** Container xoá thì `run` lại là có;
image xoá thì `pull` lại. **Volume xoá là mất dữ liệu vĩnh viễn.**
Và "unused" chỉ nghĩa là không container nào đang chạy — database vừa dừng để bảo trì
cũng tính.

**Thứ tự an toàn → nguy hiểm:**

```
1. docker system df            <- XEM trước, không xoá gì
2. docker builder prune        <- an toàn nhất, chỉ mất tốc độ build
3. docker container prune      <- an toàn, container đã dừng
4. docker image prune          <- chỉ dangling image
5. docker system prune -a      <- phải pull lại image, chậm nhưng không mất data
```

**Không gõ:** `docker volume prune -a`, và không gõ bất kỳ `prune` nào trên production
theo phản xạ.

---

## 10. Cần nhớ nguyên văn

1. **Mỗi process có 3 ống: 0 stdin, 1 stdout, 2 stderr.** Docker cầm đầu kia của ống 1 và 2.
2. **Docker ghi lại CÁI ỐNG, không phải "PID 1".** Con thừa kế ống → log hiện.
   `docker exec` có ống riêng → log không hiện.
3. **Ống stdout thì thừa kế. Tín hiệu thì không.** Giải thích cả hai hiện tượng ở bài 1.2.
4. **`/var/log/nginx/*.log` là symlink tới `/dev/stdout`.** `cat` nó sẽ **treo**, không phải rỗng.
5. **`docker exec` không thấy biến do PID 1 tự export**, và vô dụng với container đã chết.
6. **Image slim không có `ps`.** Dùng `/proc/1/cmdline`, `docker top`, hoặc sidecar.
7. **Log Docker mặc định không xoay vòng** — đặt `--log-opt max-size`.
8. **Exit code là do APP quyết định.** `143` chỉ là mặc định khi app không tự xử lý SIGTERM.
9. **`.dockerignore` quan trọng khi `COPY . .`** — BuildKit tự lọc khi COPY đường dẫn cụ thể.
10. **`docker volume prune -a` là lệnh nguy hiểm nhất trong Docker.**
