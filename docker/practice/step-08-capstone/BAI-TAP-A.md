# Capstone — Phần A: Đóng gói

Chạy trong **PowerShell**. Ghi trả lời vào `tra_loi.txt`, **dán output thật** cho mọi câu có số đo.

> Mentor đã tự làm lời giải cho toàn bộ phần này và đo thật trên máy bạn (Docker 29.5.2) ngày 18/12/2026.
> Mọi câu hỏi đã được kiểm là **phân biệt được** điều nó hỏi. Số của bạn lệch nhiều → báo lại, đừng sửa cho khớp.

**Quy ước tên** (để các phần sau dùng lại):

| Image | Tag |
|---|---|
| `cap-api` | `fat`, `fat-v2`, `layered`, `layered-v2`, `ubuntu`, `distroless` |
| `cap-web` | `1`, `2` |
| `cap-worker` | `full`, `prod`, `prodcache` |

```powershell
cd docker/practice/step-08-capstone/app
docker network create cap-net
```

---

## A1 — Dockerfile đầu tiên cho `api` (fat jar)

Viết `app/api/Dockerfile.fat`. **Tiêu chí chấp nhận:**

1. Multi-stage: stage build dùng `maven:3.9-eclipse-temurin-21`, stage chạy dùng `eclipse-temurin:21-jre-alpine`.
2. Copy `pom.xml` → `mvn dependency:go-offline` → copy `src` → `mvn package -DskipTests` (đúng mẫu bạn đã làm ở buổi 2).
3. Bước `package` **không** dùng `-q`, vì A2 cần đọc log tải dependency.
4. Chạy bằng user non-root, và `ENTRYPOINT`/`CMD` viết ở exec form.

Chạy (chưa có DB nên tắt bước tạo bảng):

```powershell
docker build -f api/Dockerfile.fat -t cap-api:fat api
docker run -d --name api --network cap-net -p 18080:8080 -e SQL_INIT_MODE=never cap-api:fat
Start-Sleep 12
curl.exe -s localhost:18080/api/ping
docker exec api id
docker images cap-api
```

**Q1.** Dán 3 output trên: `ping`, `id` và kích thước image.

---

## A2 — Sửa 1 dòng code thì build lại tốn gì

Mở `JobController.java`, đổi `"version", "1.0.0"` thành `"1.0.1"`, rồi build lại và giữ log:

```powershell
$t = Measure-Command { docker build --progress=plain -f api/Dockerfile.fat -t cap-api:fat-v2 api *> build-fat-v2.log }
$t.TotalSeconds
Select-String 'CACHED|^#\d+ \[' build-fat-v2.log
(Select-String 'Downloaded from' build-fat-v2.log).Count
```

**Q2.** Những bước nào `CACHED`, những bước nào chạy lại? Điều này có đúng như bạn mong đợi từ lý thuyết layer cache không?

**Q3.** Bước `package` có tải dependency không? Bao nhiêu file? Bạn đã chạy `go-offline` rồi, vậy vì sao vẫn tải?
Kiểm chứng giả thuyết của bạn: tạm sửa bước `package` thành `mvn -B -o package -DskipTests`
(`-o` = offline, cấm lên mạng) rồi build với `--no-cache`. Dán dòng `[ERROR]` đầu tiên và
cho biết artifact nào bị thiếu. Xong thì **trả lại** như cũ.

**Q4.** Viết thêm `api/Dockerfile.cachemount`: bỏ bước `go-offline`, dùng
`RUN --mount=type=cache,target=/root/.m2 mvn -B package -DskipTests`.
Đổi version **3 lần liên tiếp** (`2.0.1`, `2.0.2`, `2.0.3`), mỗi lần build **cả hai** Dockerfile
(tag tạm `cap-api:tmp`, đo như A2) và điền bảng:

| Lần | `fat`: giây / số file tải | `cachemount`: giây / số file tải |
|---|---|---|
| 1 | | |
| 2 | | |
| 3 | | |

Ở lần 1, cột `cachemount` có gì bất thường? Giải thích.

**Q5.** *(suy luận)* Thư mục `/root/.m2` của cache mount có nằm trong image cuối không? Trên CI mà
**mỗi lần build là một runner mới tinh**, cache mount còn giúp được gì không? Lúc đó số file tải sẽ giống cột nào, ở dòng nào trong bảng Q4?

---

## A3 — Layered jar: khi sửa code thì bao nhiêu MB thật sự đổi

**Lý thuyết.** File fat jar gói cả dependency (khoảng 37MB) lẫn code của bạn vào **một file**. Bạn sửa
1 dòng thì file đó đổi, kéo theo cả layer chứa nó đổi. Spring Boot có sẵn công cụ tách jar
thành 4 thư mục, xếp theo tần suất thay đổi từ ít tới nhiều:

```bash
java -Djarmode=tools -jar target/api-1.0.0.jar extract --layers --launcher --destination /extracted
```

Ta `COPY` mỗi thư mục thành **một layer riêng**, cái ít đổi nhất copy trước. Lúc đó jar không còn
nữa, app được khởi động bằng class `org.springframework.boot.loader.launch.JarLauncher`.

Viết `api/Dockerfile.layered` (giữ nguyên stage build kiểu A1, chỉ đổi phần extract và stage chạy).
Vì Q4 đã ghi đè version, hãy build lại **cả 4 tag** cho thống nhất:

| Version trong `JobController.java` | Build |
|---|---|
| `1.0.0` | `cap-api:fat` (từ `Dockerfile.fat`) và `cap-api:layered` |
| `1.0.1` | `cap-api:fat-v2` và `cap-api:layered-v2` |

```powershell
docker history cap-api:fat-v2     --format "{{.Size}}`t{{.CreatedBy}}" | Select-Object -First 5
docker history cap-api:layered-v2 --format "{{.Size}}`t{{.CreatedBy}}" | Select-Object -First 8
```

**Q6.** Tên 4 thư mục mà lệnh extract sinh ra là gì? Bạn xếp chúng theo thứ tự nào, và vì sao lại là thứ tự đó?

**Q7.** Từ `v1` lên `v2`, mỗi kiểu có **bao nhiêu layer** đổi và layer đó nặng bao nhiêu?
So kích thước **toàn bộ image** của `fat` với `layered`. Bạn rút ra kết luận gì?

**Q8.** *(nối với buổi 4)* Bạn `docker push` bản `v2` lên registry, máy chủ đã có sẵn `v1`.
Mỗi kiểu phải upload khoảng bao nhiêu? Dòng nào trong output `push` sẽ ghi `Layer already exists`?

**Q9.** Vì sao `ENTRYPOINT ["java", "-jar", "app.jar"]` không còn dùng được với bản layered?

---

## A4 — alpine vs ubuntu vs distroless *(bài còn nợ từ buổi 2)*

Từ `Dockerfile.layered`, viết thêm 2 biến thể chỉ khác stage chạy:

| File | Base của stage chạy | User |
|---|---|---|
| `Dockerfile.layered` | `eclipse-temurin:21-jre-alpine` | như A1 |
| `Dockerfile.ubuntu` | `eclipse-temurin:21-jre` | `useradd -r -u 10001 app` |
| `Dockerfile.distroless` | `gcr.io/distroless/java21-debian12:nonroot` | image đã có sẵn user non-root, **không** chạy được `RUN useradd` (vì sao?) |

Chạy cả 3 (không cần `-p`), đợi 12s, rồi với **mỗi** container:

```powershell
docker logs <tên> 2>&1 | Select-String 'Started ApiApplication'
docker exec <tên> sh -c 'id'
docker exec <tên> wget -qO- localhost:8080/api/ping
docker exec <tên> curl -s localhost:8080/api/ping
docker inspect <tên> --format '{{.Config.User}}'
```

**Q10.** Điền bảng: kích thước image · thời gian khởi động · uid · có `sh` / `wget` / `curl` không.

**Q11.** Ở Phần C bạn sẽ phải viết `HEALTHCHECK` cho `api`. Với **từng** base image, bạn định gọi
health endpoint bằng công cụ nào? Base image nào làm khó bạn nhất, và bạn sẽ xử lý ra sao?

**Q12.** Chọn một base image cho `api` của capstone và nêu lý do. Nêu **một** tình huống mà bạn sẽ **không** dùng distroless.

---

## A5 — `web`: nginx chạy non-root

Viết `app/web/Dockerfile` và `app/web/nginx.conf`. **Tiêu chí chấp nhận:**

1. Multi-stage: build bằng `node:22-alpine` với `npm ci`, sau đó chạy bằng `nginxinc/nginx-unprivileged:alpine`.
2. nginx nghe cổng `8080`, có SPA fallback (`try_files ... /index.html`).
3. `/api/` được proxy sang `http://api:8080`.
4. Chạy **trong `cap-net`** cùng container `api` của A1.

```powershell
docker build -t cap-web:1 web
docker run -d --name web --network cap-net -p 18090:8080 cap-web:1
curl.exe -s localhost:18090/api/ping
curl.exe -s -o NUL -w "%{http_code}`n" localhost:18090/jobs/123
curl.exe -s -o NUL -w "%{http_code} %{content_type}`n" localhost:18090/assets/khong-co.js
docker exec web id
```

**Q13.** Dán 4 output. Một file `.js` **không tồn tại** mà server trả về status và content-type như vậy:
hậu quả là gì khi deploy bản mới trong lúc người dùng vẫn đang mở tab bản cũ? Sửa `nginx.conf` để
`/assets/` không tồn tại trả về `404` mà SPA fallback vẫn chạy. Build ra `cap-web:2`, dán lại output của cả 3 lệnh `curl`.

**Q14.** Nhiều blog viết: *"process non-root không bind được cổng < 1024"*. Bạn hãy thử:
đổi `listen 8080` thành `listen 80` (chỉ để thử), build, chạy với `-p 18099:80`, rồi `curl` vào.
Kết quả thế nào? Dán thêm output của
`docker run --rm alpine:3.20 cat /proc/sys/net/ipv4/ip_unprivileged_port_start`
và giải thích. Xong thì **trả lại** `8080`.

---

## A6 — `worker`: dependency nào thật sự cần lúc chạy

Viết 2 Dockerfile cho `worker` (`node:22-alpine`, chạy bằng user `node`, `CMD` ở exec form): một bản dùng
`npm ci`, một bản dùng `npm ci --omit=dev`. Build ra `cap-worker:full` và `cap-worker:prod`.

```powershell
docker images cap-worker
docker run --rm cap-worker:full du -sh /app/node_modules
docker run --rm cap-worker:prod du -sh /app/node_modules
docker history cap-worker:prod --format "{{.Size}}`t{{.CreatedBy}}" | Select-String 'npm ci'
docker run -d --name worker --network cap-net cap-worker:prod
Start-Sleep 3; docker logs worker
```

**Q15.** Điền số: kích thước image và `node_modules` của 2 bản. Trong `devDependencies` có gói nào?
Vì sao nó không cần có mặt lúc chạy?

**Q16.** Layer `npm ci --omit=dev` **nặng hơn** `node_modules`. Hãy tìm xem phần dư nằm ở thư mục nào
(gợi ý: chạy `du` với `-u root`, tìm ở home của root). Sửa bằng cache mount để ra `cap-worker:prodcache`,
rồi so kích thước layer trước và sau.

**Q17.** `docker logs worker` đang in gì? Vì sao container **không** chết dù không có Redis? *(Đọc `src/index.js`.)*

---

## A7 — `.dockerignore`: có thật sự cần không

Viết `.dockerignore` cho `api` (bỏ `target/`) và `web` (bỏ `node_modules/`, `dist/`).
Trong `web`, chạy `npm install` trên máy trước (để có `node_modules` thật, như khi bạn dev).
Đo dòng `transferring context` cho **4 trường hợp**: (`api`, `web`) × (có, không có `.dockerignore`):

```powershell
docker build --progress=plain -f api/Dockerfile.layered -t cap-api:ctx api 2>&1 | Select-String 'transferring context'
docker build --progress=plain -t cap-web:ctx web 2>&1 | Select-String 'transferring context'
```

*(Để bỏ `.dockerignore`: đổi tên tạm thành `.dockerignore.bak`.)*

**Q18.** Điền 4 con số. Trường hợp nào **không** thay đổi dù `api/target/` nặng khoảng 37MB? Giải thích bằng
cách BuildKit quyết định gửi file nào vào context. Từ đó, khi nào `.dockerignore` mới thật sự quan trọng?

---

## Nộp bài

Trong `tra_loi.txt`: Q1–Q18 cùng output thật. Nộp kèm toàn bộ Dockerfile, `nginx.conf` và `.dockerignore` bạn đã viết.
Dọn dẹp khi xong (Phần B dùng lại các image, **đừng** xoá image):

```powershell
docker rm -f api web worker
```
