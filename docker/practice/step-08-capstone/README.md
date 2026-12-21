# Step 08 — Capstone: tự dựng cả hệ thống từ số 0

> Bài tổng hợp sau khi xong lý thuyết. **Không có Dockerfile, compose hay config nào được cho sẵn**:
> bạn tự viết hết. Mentor chỉ đưa ra yêu cầu, tiêu chí chấp nhận và câu hỏi.

## Hệ thống

```
                ┌──────────── cap-net ────────────┐
 trình duyệt ──▶│ web (nginx) ──/api/──▶ api (Spring Boot) ──▶ db (Postgres)
                │                          │                   ▲
                │                          └──▶ cache (Redis) ◀─┤
                │                                   ▲          │
                │                         worker (Node) ───────┘
                └─────────────────────────────────┘
```

| Service | Thư mục | Việc của nó |
|---|---|---|
| `api` | [app/api/](app/api/) | `POST /api/jobs` lưu job vào Postgres, đẩy id vào Redis. `GET /api/ping` không cần DB |
| `web` | [app/web/](app/web/) | React + Vite, gọi `/api/jobs` mỗi 2s |
| `worker` | [app/worker/](app/worker/) | Lấy job từ Redis, xử lý `JOB_SECONDS` giây, ghi `DONE` |
| `db` / `cache` | — | Image chính thức, bạn tự cấu hình ở Phần C |

## Lộ trình

| Phần | Nội dung | Đề | Trạng thái |
|---|---|---|---|
| **A** | Đóng gói: multi-stage, cache Maven, layered jar, so base image, nginx non-root, `.dockerignore` | [BAI-TAP-A.md](BAI-TAP-A.md) | 🟡 đang làm |
| B | PID 1 & graceful shutdown cho `worker` | — | ⏳ |
| C | Compose: healthcheck thật, `depends_on`, tách network, volume | — | ⏳ |
| D | Secret & cấu hình | — | ⏳ |
| E | Tài nguyên: limit, OOM, `restart`, xoay vòng log | — | ⏳ |
| F | Registry: tag, digest, `buildx --platform` | — | ⏳ |
| G | Sự cố: 6 lỗi cài sẵn, chỉ có triệu chứng | — | ⏳ |

Đề của mỗi phần chỉ được viết **sau khi** mentor đã tự làm lời giải và đo thật trên máy này.
