# Bài tập 1.2 — Vòng đời container & PID 1

> ⚠️ **Bản sửa lần 2 (2026-09-14).** Bài 2 bản đầu dùng `sleep` để so sánh shell form
> và exec form — **đó là phép thử sai**, vì `sleep` không có SIGTERM handler nên cả hai
> trường hợp đều ra 137. Đã thay bằng app Java thật (có shutdown hook).
> Chi tiết vì sao: xem [DAP-AN.md](DAP-AN.md).

Chạy trong **PowerShell**. Ghi trả lời vào `Tra_loi.txt`.

---

## Chuẩn bị

```powershell
docker rm -f t1 t2 t3 js je 2>$null
```

Build 2 image từ cùng một app Java (`app/App.java` — có shutdown hook giống
`@PreDestroy` của Spring Boot):

```powershell
javac -d app app/App.java
docker build -f Dockerfile.shell-form -t lab:shell .
docker build -f Dockerfile.exec-form  -t lab:exec  .
```

---

## Bài 1 — Ai là PID 1

```powershell
docker run --rm ubuntu:24.04 sh -c "ps -ef"
docker run --rm ubuntu:24.04 sh -c "exec ps -ef"
```

**Q1.** Hai lệnh khác nhau chỗ nào trong bảng process? Vì sao?

---

## Bài 2 — Signal có tới nơi không (app Java thật)

```powershell
docker run -d --name js lab:shell
docker run -d --name je lab:exec
Start-Sleep 3

docker exec js ps -ef
docker exec je ps -ef

Measure-Command { docker stop -t 10 js } | Select TotalSeconds
Measure-Command { docker stop -t 10 je } | Select TotalSeconds
docker inspect js je --format "{{.Name}} Exit={{.State.ExitCode}}"

docker logs js
docker logs je
```

**Q2.** Điền bảng:

| | PID 1 là gì | Thời gian stop | Exit code | Shutdown hook có chạy? |
|---|---|---|---|---|
| `js` (shell form) | | | | |
| `je` (exec form) | | | | |

**Q3.** Nhìn `docker logs js` — log kết thúc thế nào? So với `docker logs je`.
Điều đó nói gì về việc app có kịp dọn dẹp hay không?

---

## Bài 2b — Phép thử KHÔNG phân biệt được (hiểu vì sao mới quan trọng)

```powershell
docker run -d --name t1 ubuntu:24.04 sh -c 'sleep 600'
docker run -d --name t2 ubuntu:24.04 sh -c 'exec sleep 600'
Start-Sleep 1
Measure-Command { docker stop -t 10 t1 } | Select TotalSeconds
Measure-Command { docker stop -t 10 t2 } | Select TotalSeconds
docker inspect t1 t2 --format "{{.Name}} Exit={{.State.ExitCode}}"
```

**Q4.** `t2` đã dùng `exec` (sleep là PID 1) nhưng kết quả vẫn **giống hệt** `t1`.
Vì sao `exec` không cứu được ở đây, trong khi nó cứu được app Java ở Bài 2?

> Gợi ý: có **hai** điều kiện phải thoả để graceful shutdown xảy ra.
> `exec` chỉ lo được **một**.

**Q5.** Thêm phép thử thứ ba:
```powershell
docker run -d --name t3 ubuntu:24.04 sh -c 'trap "echo BAT DUOC; exit 143" TERM; sleep 600 & wait'
Start-Sleep 1
Measure-Command { docker stop -t 10 t3 } | Select TotalSeconds
docker inspect t3 --format "Exit={{.State.ExitCode}}"; docker logs t3
```
`t3` có PID 1 vẫn là `sh` (không dùng `exec`) mà lại dừng nhanh và ra 143.
Giải thích. Điều này chứng minh điều gì về vai trò của `exec`?

---

## Bài 3 — CMD bị ghi đè

```powershell
docker run --rm ubuntu:24.04
docker run --rm ubuntu:24.04 echo "xin chao"
```

**Q6.** Lệnh 1 không in gì, lệnh 2 in ra chữ. Chuyện gì đã xảy ra với `CMD` của image?

**Q7.** Nếu image dùng `ENTRYPOINT ["echo"]` thay vì `CMD`,
thì `docker run img "xin chao"` in ra gì?

---

## Bài 4 — Suy luận, không cần chạy

**Q8.** Đoạn này sai ở đâu, sửa thế nào?
```dockerfile
ENV APP_HOME=/opt/app
CMD ["java", "-jar", "$APP_HOME/app.jar"]
```

**Q9.** Service Spring Boot gọi `ProcessBuilder` chạy `ffmpeg` mỗi lần user upload video.
Chạy 2 ngày thì container vẫn "Up" nhưng không nhận request nữa, log không báo lỗi gì.
Chẩn đoán, và nói **hai** thứ cần sửa trong Dockerfile / lệnh run.

**Q10.** Entrypoint script sau thiếu một thứ làm hỏng graceful shutdown. Chỉ ra và sửa.
```bash
#!/bin/sh
set -e
until nc -z "$DB_HOST" 5432; do sleep 1; done
java -jar /app/app.jar "$@"
```

---

## Dọn dẹp

```powershell
docker rm -f t1 t2 t3 js je 2>$null
docker rmi lab:shell lab:exec 2>$null
```

---

## Tự chấm

- [ ] Tôi nói được **hai** nhiệm vụ của PID 1.
- [ ] Tôi giải thích được vì sao `CMD java -jar app.jar` là bug production.
- [ ] Tôi biết `exec` làm gì, và biết nó **không** làm gì.
- [ ] Tôi biết khi nào cần `--init` và khi nào không.
- [ ] Tôi phân biệt được `CMD` và `ENTRYPOINT` bằng một câu.
