# Bài tập 1.6 — Dockerfile đầu tiên & bộ đồ nghề vận hành

Chạy trong **PowerShell**. Ghi trả lời vào `Tra_loi.txt`.

> Mọi lệnh đã được mentor **chạy thật** trên máy này, và mọi câu suy luận đã được
> **tự giải lại** trước khi ra đề. Kết quả bạn khác → báo lại.

---

## Chuẩn bị

```powershell
cd app
docker build -t lab:app .
docker rm -f lg1 ng1 demo e1 2>$null
```

---

## Bài 1 — `docker logs` đọc cái gì

```powershell
docker run -d --name lg1 alpine:3.20 sh -c 'i=0; while true; do i=$((i+1)); echo "ra STDOUT $i"; echo "ra FILE $i" >> /var/log/app.log; sleep 1; done'
Start-Sleep 3
docker logs lg1
docker exec lg1 cat /var/log/app.log
```

**Q1.** `docker logs` in ra dòng nào? File `/var/log/app.log` chứa dòng nào?

**Q2.** App ghi **cả hai** chỗ. Vì sao `docker logs` chỉ thấy một?
Phát biểu quy tắc bằng một câu.

**Q3.** Suy ra: app chạy trong container nên ghi log ra đâu? Vì sao **không nên**
ghi ra file như thói quen trên server thường?

---

## Bài 2 — 🔴 Lỗ hổng buổi nginx: vì sao `cat access.log` ra rỗng

```powershell
docker run -d --name ng1 -p 9090:80 nginx:alpine
Start-Sleep 2
docker exec ng1 ls -la /var/log/nginx/
curl http://localhost:9090
docker exec ng1 cat /var/log/nginx/access.log      # <- Ctrl+C nếu nó treo
docker logs ng1
```

**Q4.** `ls -la /var/log/nginx/` cho thấy `access.log` và `error.log` **thật sự là gì**?

**Q5.** `cat access.log` xảy ra chuyện gì? (chạy xong có trả về không?)
Giải thích tại sao — gợi ý: bạn đang `cat` một đầu **ghi** của pipe.

**Q6.** `docker logs ng1` có thấy dòng request từ `curl` không?

**Q7.** Vì sao image nginx chính thức lại cố tình làm symlink như vậy?

---

## Bài 3 — `docker exec` kế thừa gì, và nó nói dối chỗ nào

```powershell
docker run -d --name e1 -e LOI_CHAO=xinchao alpine:3.20 sh -c 'export CHI_CO_PID1=abc; sleep 300'
Start-Sleep 1
docker exec e1 sh -c 'echo $LOI_CHAO'
docker exec e1 sh -c 'echo $CHI_CO_PID1'

docker stop e1
docker exec e1 echo hi
```

**Q8.** Biến đặt bằng `docker run -e` — `exec` có thấy không?
Biến do PID 1 `export` — `exec` có thấy không? Giải thích khác biệt.

**Q9.** `docker exec` trên container **đã dừng** ra lỗi gì?
Suy ra: muốn khám nghiệm một container đã chết thì dùng lệnh nào thay thế?

---

## Bài 4 — Khi image không có công cụ debug

```powershell
docker run -d --name demo -p 3000:3000 -e APP_VERSION=1.2.3 lab:app
Start-Sleep 2
docker exec demo ps -eo pid,args
```

**Q10.** Lệnh trên báo lỗi gì? Vì sao image `node:22-slim` lại thiếu thứ cơ bản như `ps`?

Ba cách thay thế — chạy cả ba:
```powershell
docker exec demo cat /proc/1/cmdline
docker top demo
docker run --rm --pid=container:demo alpine:3.20 ps -eo pid,args
```

**Q11.** Cách nào **không cần** container có sẵn công cụ gì? Cách nào chạy **từ ngoài**,
không đụng vào container?

**Q12.** Cách thứ ba dùng lại một cờ bạn đã học ở **bài 1.1**. Cờ nào, và nó làm gì?

---

## Bài 5 — Đọc Dockerfile tham chiếu

Mở [app/Dockerfile](app/Dockerfile). Nó gói lại mọi thứ đã học từ bài 1.2 → 1.5.

**Q13.** Giải thích **bốn** quyết định trong file đó, mỗi cái một câu:
| Dòng | Vì sao viết thế |
|---|---|
| `COPY package.json .` đứng **trước** `RUN npm install` | |
| `COPY src ./src` đứng **sau** `RUN npm install` | |
| `EXPOSE 3000` | |
| `CMD ["node", "src/index.js"]` (dạng mảng) | |

**Q14.** File [app/.dockerignore](app/.dockerignore) có `node_modules`.
Nếu **xoá** dòng đó đi, chuyện gì xảy ra với kích thước build context và kích thước image?
Thử thật rồi trả lời — đừng suy từ lý thuyết.

> ⚠️ Bản đầu của câu này hỏi "hai chuyện xấu nào xảy ra". Sai: Dockerfile này không có
> `COPY . .` nên BuildKit chỉ gửi đúng file nó tham chiếu — xoá dòng đó **không gây hậu quả gì**.
> Học viên phát hiện ngày 2026-10-01. Xem [DAP-AN.md](DAP-AN.md) mục Q14.

```powershell
Measure-Command { docker stop demo } | Select TotalSeconds
docker inspect demo --format "{{.State.ExitCode}}"
docker logs demo
```

**Q15.** `docker stop` mất bao lâu? Exit code bao nhiêu?

**Q16.** *(bẫy)* Bài 1.2 dạy "dừng tử tế thì exit **143**". Ở đây exit code **khác 143**.
Đọc `src/index.js` rồi giải thích vì sao. Điều đó nói gì về việc **ai** quyết định exit code?

**Q17.** `docker logs demo` sau khi stop có mấy dòng liên quan tới SIGTERM?
So với bài 1.2 (shell form) thì khác chỗ nào?

---

## Bài 6 — Một phát hiện thú vị

```powershell
docker inspect demo --format "{{.Config.Cmd}} (Path={{.Path}})"
docker exec demo cat /usr/local/bin/docker-entrypoint.sh
```

**Q18.** `docker inspect` báo `Path=docker-entrypoint.sh`, nhưng `/proc/1/cmdline`
ở Q10 lại ra `node src/index.js`. Mâu thuẫn? Đọc dòng cuối của script rồi giải thích.

**Q19.** Dòng cuối đó chính là mẫu bạn học ở bài 1.2. Điều này nói gì về việc
mẫu đó có phải "lý thuyết hàn lâm" hay không?

---

## Bài 7 — Dọn rác

```powershell
docker system df
docker system df -v
```

**Q20.** Điền bảng từ máy bạn:

| Loại | TOTAL | SIZE | RECLAIMABLE |
|---|---|---|---|
| Images | | | |
| Containers | | | |
| Local Volumes | | | |
| Build Cache | | | |

**Q21.** `Build Cache` **không** hiện trong `docker images`. Nó là gì, sinh ra từ đâu?

**Q22.** Đọc kỹ help rồi trả lời — **đừng đoán**:
```powershell
docker system prune --help
docker volume prune --help
```
| Lệnh | Xoá gì | **KHÔNG** xoá gì |
|---|---|---|
| `docker system prune` | | |
| `docker system prune -a` | | |
| `docker volume prune` | | |
| `docker volume prune -a` | | |

**Q23.** Lệnh nào trong bảng trên **nguy hiểm nhất**? Vì sao?

**Q24.** Bạn cần giải phóng đĩa gấp trên máy dev. Xếp thứ tự **an toàn → nguy hiểm**
các lệnh bạn sẽ gõ, và nói lệnh nào bạn **sẽ không gõ**.

---

## Dọn dẹp

```powershell
docker rm -f lg1 ng1 demo e1 2>$null
```

---

## Tự chấm

- [ ] Tôi biết `docker logs` đọc gì và **không** đọc gì.
- [ ] Tôi giải thích được vì sao `cat access.log` trong container nginx vô dụng.
- [ ] Tôi biết 3 cách xem process khi image không có `ps`.
- [ ] Tôi viết được Dockerfile đúng mà không cần tra cứu, và giải thích được từng dòng.
- [ ] Tôi biết chính xác từng lệnh `prune` xoá gì — không đoán.
