# Bài tập 1.5 — Network

Chạy trong **PowerShell**. Ghi trả lời vào `Tra_loi.txt`.

> Mọi lệnh dưới đây đã được mentor **chạy thật trên máy này** trước khi ra đề.
> Nếu kết quả bạn khác, đó là tín hiệu đáng điều tra — báo lại.

---

## Chuẩn bị

```powershell
docker rm -f n1 n2 m1 m2 a1 b1 web caller hostnet 2>$null
docker network rm mang-rieng mang-a mang-b 2>$null
```

---

## Bài 1 — Bridge mặc định: vì sao gọi tên không được

```powershell
docker run -d --name n1 alpine:3.20 sleep 300
docker run -d --name n2 alpine:3.20 sleep 300

docker exec n1 ping -c1 -W2 n2
docker inspect n2 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
docker exec n1 ping -c1 -W2 <IP_vua_lay_duoc>
```

**Q1.** Ping theo **tên** ra lỗi gì? Ping theo **IP** thì sao?

**Q2.** Hai container này **có** thông nhau về mạng (IP ping được).
Vậy thứ còn thiếu là gì?

**Q3.** Vì sao **không nên** dùng IP để container gọi nhau, dù nó chạy được?

---

## Bài 2 — Mạng tự tạo

```powershell
docker network create mang-rieng
docker run -d --name m1 --network mang-rieng alpine:3.20 sleep 300
docker run -d --name m2 --network mang-rieng alpine:3.20 sleep 300

docker exec m1 ping -c1 -W2 m2
docker exec m1 nslookup m2
```

**Q4.** Lần này ping theo tên có được không? `nslookup m2` trả về gì?

**Q5.** Khác biệt duy nhất so với Bài 1 là `--network mang-rieng`.
Vậy mạng tự tạo cho thêm **tính năng** gì mà bridge mặc định không có?

**Q6.** Nếu `m2` chết rồi được `docker run` lại, IP của nó có thể đổi.
Code trong `m1` nối tới `m2` có phải sửa không? Vì sao?

---

## Bài 3 — 🔴 Hai cái bẫy ngược nhau về cổng

```powershell
docker run -d --name web --network mang-rieng -p 8080:80 nginx:alpine
docker run -d --name caller --network mang-rieng alpine:3.20 sleep 300
Start-Sleep 2

# Từ CONTAINER khác:
docker exec caller wget -qO- -T2 http://web:80
docker exec caller wget -qO- -T2 http://web:8080

# Từ MÁY HOST:
curl http://localhost:8080
curl http://localhost:80
```

**Q7.** Điền bảng — cái nào chạy, cái nào thất bại:

| Gọi từ đâu | Địa chỉ | Kết quả |
|---|---|---|
| container `caller` | `http://web:80` | |
| container `caller` | `http://web:8080` | |
| máy host | `http://localhost:8080` | |
| máy host | `http://localhost:80` | |

**Q8.** Hai dòng đầu và hai dòng cuối **ngược nhau**. Phát biểu quy tắc bằng một câu.

**Q9.** `-p 8080:80` — số nào là cổng host, số nào là cổng container?
Mẹo nào giúp bạn không bao giờ nhớ nhầm?

**Q10.** *(tình huống thật)* Spring Boot chạy trong container, `application.yml` ghi:
```yaml
spring.datasource.url: jdbc:postgresql://localhost:5433/mydb
```
Postgres chạy ở container tên `db`, cùng mạng, publish `-p 5433:5432`.
App báo `Connection refused`. Chỉ ra **hai** lỗi trong chuỗi URL đó và viết lại cho đúng.

> ⚠️ Bản đầu của câu này ghi `localhost:5432` — chỉ có **một** lỗi, không phải hai.
> Học viên phát hiện ngày 2026-09-16. Đã sửa cổng thành `5433` để câu hỏi khớp với đề bài.

---

## Bài 4 — `localhost` và `host.docker.internal`

```powershell
docker exec caller wget -qO- -T2 http://localhost:80
docker exec caller wget -qO- -T2 http://host.docker.internal:8080
docker exec caller nslookup host.docker.internal
```

**Q11.** `localhost` bên trong container trỏ về đâu? (nginx đang chạy ở container `web`,
nhưng lệnh đầu vẫn thất bại — vì sao?)

**Q12.** `host.docker.internal` phân giải ra IP nào? Nó dùng để làm gì?

**Q13.** Khi nào bạn **cần** `host.docker.internal`, và vì sao **không nên** dùng nó
trong `docker-compose.yml` của production?

---

## Bài 5 — Cô lập mạng

```powershell
docker network create mang-a
docker network create mang-b
docker run -d --name a1 --network mang-a alpine:3.20 sleep 300
docker run -d --name b1 --network mang-b alpine:3.20 sleep 300

docker exec a1 ping -c1 -W2 b1

docker network connect mang-b a1
docker exec a1 ping -c1 -W2 b1
docker inspect a1 --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}={{$v.IPAddress}} {{end}}'
```

**Q14.** Trước khi `network connect`, `a1` gọi `b1` được không? Sau khi connect thì sao?

**Q15.** Sau khi connect, `a1` có mấy IP? Điều đó nói gì về cách container tham gia mạng?

**Q16.** *(thiết kế)* Hệ thống có: `nginx` (public), `api`, `db`.
Bạn muốn `nginx` **không** nói chuyện được với `db`.
Vẽ ra cần mấy mạng, container nào nối vào mạng nào.

---

## Bài 6 — `--network host` trên Windows

```powershell
docker run -d --name hostnet --network host nginx:alpine
Start-Sleep 2
docker ps --filter name=hostnet --format "{{.Status}} [{{.Ports}}]"
curl http://localhost:80
docker exec hostnet ps aux | Select-String nginx | Measure-Object -Line
docker run --rm --network host alpine:3.20 wget -qO- -T2 http://localhost:80
```

**Q17.** Container có chạy không (`docker ps`, đếm process nginx)?
Cột `Ports` hiện gì?

**Q18.** `curl http://localhost:80` từ Windows có tới được không?
Nhưng container khác chạy `--network host` thì sao?

**Q19.** Suy ra: `--network host` bind vào mạng của **máy nào**?
Vì sao trên Linux thì lệnh này chạy tốt mà trên Windows thì không?

---

## Dọn dẹp

```powershell
docker rm -f n1 n2 m1 m2 a1 b1 web caller hostnet 2>$null
docker network rm mang-rieng mang-a mang-b 2>$null
```

---

## Tự chấm

- [ ] Tôi biết vì sao bridge mặc định không phân giải được tên.
- [ ] Tôi phát biểu được quy tắc cổng cho **cả hai chiều** (host↔container, container↔container).
- [ ] Tôi biết `localhost` trong container nghĩa là gì.
- [ ] Tôi thiết kế được mạng để cô lập `db` khỏi `nginx`.
- [ ] Tôi biết `--network host` không dùng được như mong đợi trên Windows/macOS.
