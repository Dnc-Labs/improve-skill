# Docker — lộ trình học

**Trạng thái:** 🔜 Chưa bắt đầu · **Lên kế hoạch:** 2026-09-04

> File này vừa là lộ trình cho học viên, vừa là **bản giao ca cho buổi học sau**.
> Mở session mới, đọc file này là đủ ngữ cảnh để bắt đầu ngay.

---

## Vì sao học Docker trước AWS

1. **AWS hiện đại chạy trên container.** ECS, Fargate, EKS, App Runner, Lambda (container mode),
   Elastic Beanstalk — đầu vào đều là **Docker image**. Học AWS trước sẽ học cách deploy kiểu cũ
   (EC2 + SSH + copy `.jar`), đang bị thay thế.
2. **Đã dùng Docker cả buổi nginx và lộ ra đúng 4 lỗ hổng nền tảng** (xem mục dưới).
3. **Vòng lặp học nhanh và miễn phí.** Docker: thử ý tưởng mất vài giây, 0đ.
   AWS: vài phút mỗi lần, và quên tắt tài nguyên là nhận hoá đơn thật.
4. **Kiến thức mang đi được.** Docker giống nhau ở mọi cloud. Kiến thức AWS mất ~40%
   nếu đổi sang GCP/Azure.
5. **Docker có điểm kết thúc rõ ràng** (~8 khái niệm cốt lõi). "Học AWS" thì không —
   hơn 200 dịch vụ, phải học theo bài toán cụ thể.

---

## 4 lỗ hổng đã lộ ra trong buổi nginx — ưu tiên lấp trước

Học viên đã chạy Docker suốt buổi nginx nhưng ở mức "copy lệnh chạy được". Các chỗ vấp thật:

| Hiện tượng đã gặp | Khái niệm còn thiếu |
|---|---|
| Sửa file mà web không đổi — hoá ra container mount thư mục **khác** | **Volume / bind mount** |
| `docker exec cat /var/log/nginx/access.log` ra **rỗng** | **Log ra stdout**, symlink `/dev/stdout` |
| Backend Node chạy nền **tự chết** | **Vòng đời process** trong container, PID 1 |
| Dùng `host.docker.internal` mà không rõ vì sao | **Docker network** |

> Đây không phải kiến thức nâng cao — đây là 4 khái niệm nền tảng nhất.
> Lấp bốn lỗ này rẻ và nhanh vì đã có ngữ cảnh thật từ buổi nginx.

---

## Lộ trình 3 buổi

### Buổi 1 — Nền tảng
- `image` vs `container` — khác nhau thế nào, vì sao container "chết"
- **Layer & cache** — vì sao thứ tự dòng trong Dockerfile quyết định tốc độ build
  *(cùng nguyên tắc "tách phần ổn định khỏi phần hay đổi" đã học ở buổi Vite)*
- **Volume vs bind mount** — dữ liệu sống ở đâu, mất khi nào
- **Network** — container gọi nhau bằng tên, `host.docker.internal` là gì
- **Vòng đời process** — `CMD` vs `ENTRYPOINT`, PID 1, vì sao container thoát ngay
- Log, `exec`, `inspect`, dọn rác (`prune`)

### Buổi 2 — Đóng gói ứng dụng thật
- Viết `Dockerfile` cho **Spring Boot** (JAR, JVM trong container, memory limit)
- Viết `Dockerfile` cho **React/Vite** — multi-stage, nối với buổi nginx
- **Multi-stage build** — giảm image từ ~700MB xuống ~200MB, đo số thật
- Tối ưu layer cache để build lại nhanh
- `.dockerignore` — vì sao thiếu nó làm build chậm và lộ secret
- Chạy bằng **non-root user** — bảo mật cơ bản
- Chọn base image: `alpine` vs `slim` vs `distroless` — trade-off thật

### Buổi 3 — Nhiều container phối hợp
- `docker-compose` — Spring Boot + Postgres + Redis + nginx chạy cùng nhau
- Biến môi trường & **secret** — cách nào an toàn, cách nào không
- `depends_on` + `healthcheck` — vì sao `depends_on` một mình là chưa đủ
- Debug khi container không nói chuyện được với nhau
- Dữ liệu bền vững cho database (volume), backup/restore

**Sau 3 buổi:** học AWS ECS/Fargate chỉ mất ~1 buổi, vì AWS lúc đó chỉ còn là *"nơi chạy image của tôi"*.

---

## Quy ước buổi học (giống các buổi trước)

1. **Bắt đầu từ VẤN ĐỀ, không từ cú pháp.** Dựng tình huống hỏng trước, rồi mới giới thiệu công cụ.
2. **Cố tình viết sai / anti-pattern** để học viên thấy vấn đề bằng mắt, rồi mới sửa.
3. **Đo số thật**, không nói chung chung ("nhanh hơn" → bao nhiêu ms).
4. **Mỗi khái niệm có phần "khi nào ĐỪNG dùng".**
5. Mentor **hỏi ngược lại**, học viên trả lời, mentor chấm đúng/sai và giải thích cơ chế.
6. Kết buổi → ghi `docs/session-<YYYY-MM-DD>.md` **nguyên văn cuộc trò chuyện**.

## Ngôn ngữ ví dụ
**Spring Boot** làm ví dụ chính (khó đóng gói hơn → đáng học hơn), đối chiếu **Node/React** khi cần.
*(Học viên chưa xác nhận lựa chọn này — hỏi lại ở đầu buổi.)*

## Môi trường đã có
- Docker 29.5.2 · Node v24.12.0 · npm 11.6.2 · Windows 11 + WSL2 (Ubuntu-26.04)
- Cần kiểm tra thêm ở đầu buổi: `java -version`, `mvn -v` hoặc `gradle -v`

## Liên kết với các buổi đã học
- [Vite & Webpack](../vite-webpack/) — layer cache dùng cùng nguyên tắc với dependency pre-bundling;
  multi-stage build phục vụ đúng kết quả `npm run build`
- [Nginx](../nginx/) — `docker-compose` ở [step-05](../nginx/practice/step-05-production/cach-B-repo-ha-tang/)
  chính là đích đến của buổi 3
