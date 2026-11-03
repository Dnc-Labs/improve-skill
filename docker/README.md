# Docker — học lại từ số 0

**Bắt đầu:** 2026-09-07 · **Trạng thái:** 🔵 Đang học — hết buổi 1, buổi 2 và 3 gần xong · **Giả định:** học viên chưa biết gì về Docker

> Học viên đã từng *chạy* container nhưng chưa hiểu cơ chế, và chưa từng viết
> `Dockerfile` / `docker-compose` để build sản phẩm thật.
> → Dạy lại từ đầu: **sâu, kỹ, mỗi bài có bài tập bắt buộc**.

---

## Cách học (giao kèo)

1. **Không nhảy cóc.** Bài sau chỉ bắt đầu khi bài trước đã làm bài tập và chấm xong.
2. **Bắt đầu từ vấn đề**, không từ cú pháp. Thấy nó hỏng trước, mới học công cụ.
3. **Đo số thật.** Không nói "nhanh hơn" — nói "4.7s → 0.0s".
4. **Mỗi khái niệm có phần "khi nào ĐỪNG dùng".**
5. Mentor hỏi ngược, học viên trả lời, mentor chấm.
6. Kết buổi → `docs/session-<ngày>.md` ghi nguyên văn.

---

## Giáo trình

### BUỔI 1 — Nền tảng (container thực sự là cái gì) ✅ HOÀN THÀNH

| Bài | Tên | Lý thuyết | Thực hành | Xong |
|-----|-----|-----------|-----------|------|
| 1.1 | **Container là gì** — namespace, cgroup, kernel dùng chung | [theory/01-container-la-gi.md](theory/01-container-la-gi.md) | [practice/step-01-container-la-gi/](practice/step-01-container-la-gi/) | ✅ 11/15 |
| 1.2 | **Vòng đời & PID 1** — signal, zombie, CMD vs ENTRYPOINT | [theory/02-vong-doi-pid1.md](theory/02-vong-doi-pid1.md) | [practice/step-02-vong-doi-pid1/](practice/step-02-vong-doi-pid1/) | ✅ |
| 1.3 | **Image & layer** — union filesystem, cache, `docker history` | [theory/03-image-layer.md](theory/03-image-layer.md) | [practice/step-03-image-layer/](practice/step-03-image-layer/) | ✅ 12/15 |
| 1.4 | **Volume & bind mount** — dữ liệu sống ở đâu, mất khi nào | [theory/04-volume-bind-mount.md](theory/04-volume-bind-mount.md) | [practice/step-04-volume-bind-mount/](practice/step-04-volume-bind-mount/) | ✅ 11/15 |
| 1.5 | **Network** — DNS nội bộ, cổng, cô lập, `host.docker.internal` | [theory/05-network.md](theory/05-network.md) | [practice/step-05-network/](practice/step-05-network/) | ✅ 16/19 |
| 1.6 | **Dockerfile đầu tiên** + `logs` / `exec` / `inspect` / `prune` | [theory/06-dockerfile-toolbox.md](theory/06-dockerfile-toolbox.md) | [practice/step-06-dockerfile-toolbox/](practice/step-06-dockerfile-toolbox/) | ✅ |

**Bản ghi buổi học:**
- 📄 [docs/session-2026-09-07.md](docs/session-2026-09-07.md) — bài 1.1, phụ lục 20 số liệu
- 📄 [docs/session-2026-09-10.md](docs/session-2026-09-10.md) — bài 1.2 + 1.3, phụ lục 25 số liệu
- 📄 [docs/session-2026-09-15.md](docs/session-2026-09-15.md) — bài 1.4 + 1.5 + 1.6, phụ lục 29 số liệu, **tổng kết buổi 1**

### BUỔI 2 — Đóng gói ứng dụng thật 🟢 GẦN XONG

> Từ đây học **trên dự án thật** của học viên (Spring Boot + React), không dùng bài mô phỏng.
> Dự án nằm ở `practice/step-07-spring-boot/real_project/` — là **repo git riêng**, không nhúng vào repo này.

| Nội dung | Xong |
|---|---|
| Dockerfile cho Spring Boot · multi-stage · layer cache · `.dockerignore` · non-root | ✅ 644MB → **453MB** |
| Dockerfile cho React/Vite + nginx · SPA fallback · biến môi trường build-time | ✅ **103MB** |
| alpine vs slim vs distroless | ❌ chưa so sánh |

### BUỔI 3 — Nhiều container phối hợp 🟢 GẦN XONG

| Nội dung | Xong |
|---|---|
| `docker compose` · `depends_on` + `healthcheck` · volume cho database · debug mạng | ✅ `docker-compose.app.yml` |
| env & secret | ❌ chưa |

### BUỔI 4 — Đưa lên AWS 🔵 KẾ TIẾP

Secret & giới hạn tài nguyên (`.env`, `env_file`, `docker history`, `-XX:MaxRAMPercentage`,
`deploy.resources.limits`, `restart:`, xoay vòng log) · registry (`tag`/`push`/`pull`,
Docker Hub vs ECR, `buildx --platform`) · deploy EC2 Free Tier

**Bản ghi buổi học:**
- 📄 [docs/session-2026-10-19.md](docs/session-2026-10-19.md) — buổi 2 + 3 trên dự án thật, Q1–Q23, **5 lần mentor sai**

---

## Môi trường (đã kiểm tra 2026-09-07)

| | |
|---|---|
| Docker | 29.5.2 |
| Docker Compose | v5.1.4 (plugin — dùng `docker compose`, không gạch ngang) |
| Java | 21.0.11 LTS |
| Maven | 3.9.16 (không có Gradle) |
| Node | v24.12.0 |
| Nền | Windows 11 + Docker Desktop + WSL2 (kernel 6.6.114.1) |

**Lưu ý Git Bash trên Windows:** đường dẫn kiểu `/rac.bin` bị Git Bash tự đổi thành
`C:/Program Files/Git/rac.bin`. Đặt `export MSYS_NO_PATHCONV=1` trước khi chạy,
hoặc dùng PowerShell.

## Ngôn ngữ ví dụ
**Spring Boot** làm ví dụ chính (khó đóng gói hơn → đáng học hơn), đối chiếu **Node/React**.

## Liên kết
- [Vite & Webpack](../vite-webpack/) — layer cache cùng nguyên tắc với dependency pre-bundling
- [Nginx](../nginx/) — `docker compose` ở step-05 là đích đến của buổi 3
