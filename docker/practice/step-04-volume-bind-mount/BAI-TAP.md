# Bài tập 1.4 — Volume & bind mount

Chạy trong **PowerShell**, từ thư mục `step-04-volume-bind-mount`. Ghi trả lời vào `Tra_loi.txt`.

> Kỷ luật từ bài 1.3: trước khi viết *"tôi nghĩ là do…"*, tìm **một lệnh chứng minh**.

---

## Chuẩn bị

```powershell
docker rm -f v1 v2 b1 web db 2>$null
docker volume rm dulieu pgdata 2>$null
$P = (Get-Location).Path
```

---

## Bài 1 — Volume sống qua `docker rm`

```powershell
docker run -d --name v1 -v dulieu:/data ubuntu:24.04 sleep 300
docker exec v1 sh -c 'echo "du lieu quan trong" > /data/file.txt'
docker rm -f v1

docker run -d --name v2 -v dulieu:/data ubuntu:24.04 sleep 300
docker exec v2 cat /data/file.txt

docker volume inspect dulieu
```

**Q1.** Container `v2` có đọc được file do `v1` tạo không? So với bài 1.3
(hai container không thấy dữ liệu của nhau) thì khác chỗ nào?

**Q2.** `Mountpoint` trong `docker volume inspect` trỏ tới đâu? Bạn có mở được đường dẫn
đó bằng File Explorer của Windows không? Vì sao?

**Q3.** `docker rm -f v2` rồi `docker volume ls` — volume `dulieu` còn không?
Điều đó nói gì về **vòng đời** của volume so với container?

---

## Bài 2 — Bind mount: sửa file trên máy, container thấy ngay

```powershell
docker run -d --name web -p 8080:80 -v "$P\web:/usr/share/nginx/html:ro" nginx:alpine
```

Mở http://localhost:8080 → thấy "PHIEN BAN 1".
Giờ sửa `web/index.html` thành "PHIEN BAN 2", lưu, **F5 trình duyệt**.

**Q4.** Trang có đổi không? **Không** restart container mà vẫn đổi — giải thích bằng
từ "bind mount".

**Q5.** Thử ghi từ phía container:
```powershell
docker exec web sh -c 'echo test > /usr/share/nginx/html/moi.txt'
```
Lỗi gì? Chữ nào trong lệnh `docker run` gây ra lỗi đó? Vì sao nên dùng nó?

**Q6.** `docker diff web` in ra gì liên quan tới `/usr/share/nginx/html`?
Giải thích (gợi ý: bind mount có nằm trong layer ghi không?)

---

## Bài 3 — 🔴 Bẫy lớn nhất: mount che khuất file của image

Image `lab:dung` có sẵn `node_modules`, `package.json`, `src` trong `/app`.

```powershell
docker run --rm lab:dung ls /app

mkdir thumuc-trong -Force
docker run --rm -v "$P\thumuc-trong:/app" lab:dung ls -la /app
```

**Q7.** Lệnh 1 liệt kê mấy thứ? Lệnh 2 liệt kê mấy thứ? Chuyện gì đã xảy ra với
`node_modules` của image?

**Q8.** Giờ so sánh với **volume** rỗng:
```powershell
docker volume rm vol_trong 2>$null
docker run --rm -v vol_trong:/app lab:dung ls /app
```
Kết quả khác hẳn Q7. **Mô tả sự bất đối xứng** giữa volume rỗng và bind mount rỗng.

**Q9.** *(quan trọng — tình huống thật)* Bạn bind mount source code để dev nóng:
```powershell
docker run -v "$PWD:/app" node:22-slim node /app/src/index.js
```
App báo `Error: Cannot find module 'express'` dù `npm install` đã chạy lúc build image.
Chẩn đoán, và nói **hai** cách sửa.

---

## Bài 4 — Chọn cái nào

**Q10.** Điền bảng — mỗi tình huống chọn `volume` / `bind mount` / `tmpfs`, kèm lý do:

| Tình huống | Chọn gì | Vì sao |
|---|---|---|
| a) Dữ liệu Postgres trong production | | |
| b) Sửa code React, muốn hot reload | | |
| c) File `nginx.conf` từ repo hạ tầng | | |
| d) Thư mục cache tạm, mất cũng không sao, cần nhanh | | |
| e) Upload của user trên server thật | | |

**Q11.** Vì sao **không nên** dùng bind mount cho dữ liệu database trên production?
Kể **hai** lý do khác nhau.

---

## Bài 5 — Tốc độ trên Windows

```powershell
docker volume rm perf 2>$null
mkdir perftest -Force

Measure-Command {
  docker run --rm -v perf:/d ubuntu:24.04 sh -c 'for i in $(seq 1 2000); do echo x > /d/f$i; done'
} | Select TotalSeconds

Measure-Command {
  docker run --rm -v "$P\perftest:/d" ubuntu:24.04 sh -c 'for i in $(seq 1 2000); do echo x > /d/f$i; done'
} | Select TotalSeconds
```

**Q12.** Chênh nhau mấy lần? Giải thích vì sao (gợi ý: máy bạn là Windows + WSL2,
file thật nằm ở đâu trong mỗi trường hợp?)

**Q13.** Suy ra: khi dev một project Node/Java trên Windows bằng Docker,
`node_modules` / `.m2` nên để ở **volume** hay **bind mount**? Vì sao?

---

## Bài 6 — Dọn rác

```powershell
docker volume ls
docker volume ls -f dangling=true
```

**Q14.** Bạn thấy nhiều volume tên là chuỗi hex dài (`0be18e5e402e...`).
Chúng ở đâu ra? Ai tạo ra chúng?

**Q15.** `docker volume prune` xoá những gì, và **không** xoá những gì?
Vì sao lệnh này **nguy hiểm hơn** `docker container prune` rất nhiều?

---

## Dọn dẹp

```powershell
docker rm -f v1 v2 web db 2>$null
docker volume rm dulieu vol_trong perf 2>$null
Remove-Item -Recurse -Force thumuc-trong, perftest -ErrorAction SilentlyContinue
```

---

## Tự chấm

- [ ] Tôi nói được khác biệt volume / bind mount bằng **một câu** mỗi loại.
- [ ] Tôi giải thích được vì sao mount che khuất file của image.
- [ ] Tôi biết sự **bất đối xứng** giữa volume rỗng và bind mount rỗng.
- [ ] Tôi biết vì sao bind mount trên Windows chậm, và khi nào điều đó quan trọng.
- [ ] Tôi hiểu vì sao `docker volume prune` đáng sợ.
