# Bài tập 1.3 — Image & layer

Chạy trong **PowerShell**, từ thư mục `app/`. Ghi trả lời vào `Tra_loi.txt`.

> Nhắc lại kỷ luật từ bài trước: trước khi viết *"tôi nghĩ là do…"*,
> tìm **một lệnh chứng minh**. Mỗi câu dưới đây đều kiểm chứng được.

---

## Bài 1 — Layer là gì, đọc `docker history`

```powershell
cd app
docker build -f Dockerfile.dung -t lab:dung .
docker history lab:dung
```

**Q1.** Lệnh nào trong Dockerfile tạo ra layer **lớn nhất**? Bao nhiêu MB?

**Q2.** Có bao nhiêu layer **0 B**? Chúng đến từ chỉ thị nào? Vì sao chúng 0 B?

**Q3.** `docker history` liệt kê cả những layer bạn **không viết** trong Dockerfile
(`ENTRYPOINT docker-entrypoint.sh`, `COPY docker-entrypoint.sh`...).
Chúng từ đâu ra?

---

## Bài 2 — Layer được DÙNG CHUNG giữa các image

```powershell
docker build -f Dockerfile.sai  -t lab:sai  .
docker images lab
docker system df -v
```

**Q4.** `docker images` báo mỗi image bao nhiêu MB? Cộng lại là bao nhiêu?

**Q5.** Nhìn cột `SHARED SIZE` và `UNIQUE SIZE` trong `docker system df -v`.
Thực tế hai image tốn bao nhiêu dung lượng đĩa?

**Q6.** Giải thích chênh lệch giữa Q4 và Q5 bằng từ "layer".

---

## Bài 3 — Cache: thứ tự dòng quyết định tốc độ

Hai Dockerfile làm **cùng một việc**, chỉ khác thứ tự:

```dockerfile
# Dockerfile.sai                    # Dockerfile.dung
FROM node:22-slim                   FROM node:22-slim
WORKDIR /app                        WORKDIR /app
COPY . .                            COPY package.json .
RUN npm install --omit=dev          RUN npm install --omit=dev
CMD [...]                           COPY src ./src
                                    CMD [...]
```

Sửa một dòng code rồi build lại **cả hai**:

```powershell
'console.log("v2")' | Set-Content src/index.js

Measure-Command { docker build -f Dockerfile.sai  -t lab:sai  . } | Select TotalSeconds
Measure-Command { docker build -f Dockerfile.dung -t lab:dung . } | Select TotalSeconds
```

**Q7.** Thời gian build lại của mỗi cái? Chênh mấy lần?

Xem bước nào được dùng lại cache:

```powershell
'console.log("v3")' | Set-Content src/index.js
docker build --progress=plain -f Dockerfile.sai  -t lab:sai  .
'console.log("v4")' | Set-Content src/index.js
docker build --progress=plain -f Dockerfile.dung -t lab:dung .
```

**Q8.** Điền bảng — bước nào `CACHED`, bước nào chạy lại?

| Bước | `Dockerfile.sai` | `Dockerfile.dung` |
|---|---|---|
| `WORKDIR /app` | | |
| `COPY ...` (đầu tiên) | | |
| `RUN npm install` | | |
| `COPY src ./src` | *(không có)* | |

**Q9.** Vì sao `RUN npm install` ở bản SAI phải chạy lại, dù `package.json`
**không hề thay đổi**?

---

## Bài 4 — Cái gì làm hỏng cache

**Q10.** Với mỗi thay đổi sau, cache bị hỏng từ layer nào trở đi? *(suy luận, không cần chạy)*

| Thay đổi | Hỏng từ đâu |
|---|---|
| a) Sửa `src/index.js` | |
| b) Thêm một dependency vào `package.json` | |
| c) Đổi `FROM node:22-slim` → `node:22-alpine` | |
| d) Thêm dòng `ENV TZ=Asia/Ho_Chi_Minh` ngay sau `FROM` | |
| e) Đổi comment `# abc` thành `# xyz` ở giữa Dockerfile | |

**Q11.** Đoạn này vì sao **luôn** phá cache mỗi lần build, dù không sửa gì?
Sửa thế nào?
```dockerfile
FROM ubuntu:24.04
RUN apt-get update
RUN apt-get install -y curl
```

**Q12.** Với Spring Boot + Maven, Dockerfile dưới đây build lại mất **3 phút mỗi lần**
dù chỉ sửa 1 dòng Java. Chỉ ra lỗi và viết lại cho đúng.
```dockerfile
FROM eclipse-temurin:21-jdk
WORKDIR /app
COPY . .
RUN mvn clean package -DskipTests
CMD ["java", "-jar", "target/app.jar"]
```

---

## Bài 5 — Container ghi vào đâu

```powershell
docker run -d --name w1 lab:dung sleep 300
docker exec w1 sh -c 'echo "du lieu quan trong" > /app/data.txt; cat /app/data.txt'
docker diff w1

docker run -d --name w2 lab:dung sleep 300
docker exec w2 cat /app/data.txt
```

**Q13.** `docker diff w1` in ra gì? Chữ `A` / `C` / `D` ở đầu dòng nghĩa là gì?

**Q14.** `w2` có đọc được `data.txt` không? Vì sao? Hai container này **dùng chung**
cái gì và **không dùng chung** cái gì?

**Q15.** `docker rm -f w1` rồi `docker run` lại — `data.txt` còn không? Điều này báo trước
vấn đề gì mà **bài 1.4 (volume)** sẽ giải quyết?

---

## Dọn dẹp

```powershell
docker rm -f w1 w2 2>$null
docker rmi lab:sai lab:dung 2>$null
```

---

## Tự chấm

- [ ] Tôi giải thích được layer là **bản ghi thay đổi**, không phải bản sao filesystem.
- [ ] Tôi biết vì sao 2 image "477MB mỗi cái" lại chỉ tốn 477MB đĩa.
- [ ] Tôi sắp xếp được thứ tự dòng trong Dockerfile để cache hoạt động.
- [ ] Tôi biết chính xác cái gì làm hỏng cache của một layer.
- [ ] Tôi biết dữ liệu container ghi ra nằm ở đâu và mất khi nào.
