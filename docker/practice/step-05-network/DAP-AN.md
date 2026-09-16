# Đáp án & chấm bài 1.5 — Network

Bài làm: [tra_loi.txt](tra_loi.txt) · Ngày chấm: 2026-09-16

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Q11 | Q12 | Q13 | Q14 | Q15 | Q16 | Q17 | Q18 | Q19 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ | ✅ | ⚠️ | ✅ | ✅ |

**16/19 trọn vẹn.** Bài sạch nhất từ đầu khoá — không câu nào sai cơ chế.

---

## 🔴 Q10 — ĐỀ CỦA MENTOR RA SAI (học viên phát hiện, lần thứ 4)

Học viên viết: *"tôi thấy chỉ có 1 lỗi này thôi"*. **Đúng.**

Đề bản đầu:

```yaml
spring.datasource.url: jdbc:postgresql://localhost:5432/mydb
```
> *"Postgres chạy ở container tên `db`, cùng mạng, có `-p 5433:5432`.
> Chỉ ra **hai** lỗi trong chuỗi URL đó."*

Soi từng phần:

| Thành phần | Đúng/Sai |
|---|---|
| `jdbc:postgresql://` | ✅ |
| `localhost` | ❌ **lỗi duy nhất** |
| `5432` | ✅ — **đúng là** cổng thật của Postgres, là số cần dùng khi container gọi container |
| `/mydb` | ✅ |

Chỉ có **một** lỗi. Mentor định gài bẫy `5433` nhưng lại viết sẵn `5432` vào URL —
tự vá luôn cái bẫy mình gài. Câu hỏi mâu thuẫn với chính nó.

Bản sửa của học viên — `jdbc:postgresql://db:5432/mydb` — **chính xác hoàn toàn**.

→ Đề đã sửa thành `localhost:5433` để khớp với tình huống.

**Rút kinh nghiệm cho mentor:** quy trình "chạy thật mọi lệnh" (cam kết 2026-09-15)
**không bắt được lỗi này**, vì Q10 là câu suy luận, không có lệnh nào để chạy.
Bước còn thiếu: **tự trả lời lại đề của chính mình** trước khi đưa cho học viên.

---

## Q1 ✅ · Q2 ✅ · Q3 ✅

```
ping n2        -> ping: bad address 'n2'
ping 172.17.0.4 -> 64 bytes from 172.17.0.4: seq=0 ttl=64 time=5.508 ms
```

Hai container **thông nhau hoàn hảo** về mạng. Thứ thiếu là **DNS**, không phải kết nối.

Q3 đúng: IP do Docker cấp động, container restart là đổi → không viết được vào config.

---

## Q4 ✅ — học viên ghi thêm chi tiết đáng giá

```
Server:  127.0.0.11
Address: 127.0.0.11:53
Name:    m2
Address: 172.19.0.3
```

`127.0.0.11` là **DNS server nội bộ của Docker**, luôn nằm ở địa chỉ đó bên trong
mọi container thuộc mạng tự tạo. Docker chèn nó vào `/etc/resolv.conf` của container.

> Nhớ con số này: khi debug lỗi DNS trong Docker, kiểm tra `127.0.0.11:53` là bước đầu tiên.

## Q5 ✅ · Q6 ✅

Mạng tự tạo cấp thêm **DNS nội bộ**. Tên container trở thành **địa chỉ ổn định** —
IP đổi thì DNS tự trả về IP mới, code không phải sửa.

---

## Q7 ✅ — bảng đúng cả 4 dòng

| Gọi từ đâu | Địa chỉ | Kết quả |
|---|---|---|
| container `caller` | `http://web:80` | ✅ `<title>Welcome to nginx!</title>` |
| container `caller` | `http://web:8080` | ❌ thất bại |
| máy host | `http://localhost:8080` | ✅ |
| máy host | `http://localhost:80` | ❌ thất bại |

---

## Q8 ⚠️ — nội dung đúng, một chữ gây hiểu nhầm

Học viên viết: *"host muốn gọi vào container thì cần container **expose** port ra"*.

Ý đúng, nhưng **`EXPOSE` là một chỉ thị CÓ THẬT trong Docker và nó KHÔNG làm việc đó.**

Kiểm chứng:

```dockerfile
FROM nginx:alpine
EXPOSE 80
```
```
$ docker run -d --name ex1 lab:expose        # KHÔNG có -p
$ docker ps
  Ports: [80/tcp]                   <- CÓ hiện!
$ docker exec ex1 sh -c 'ps aux | grep -c "[n]ginx"'
  17                                <- nginx đang chạy
$ curl http://localhost:80          # từ Windows
  KHÔNG TỚI ĐƯỢC                    <- vẫn không vào được
```

| | `EXPOSE 80` (Dockerfile) | `-p 8080:80` (docker run) |
|---|---|---|
| Làm gì | **Chỉ là tài liệu** — "image này nghe ở cổng 80" | **Thật sự mở cửa** host → container |
| Có mở cổng không | ❌ **Không** | ✅ Có |
| Hiện trong `docker ps` | Có (gây hiểu nhầm) | Có |

`EXPOSE` chỉ giúp người đọc Dockerfile biết nên publish cổng nào, và giúp
`docker run -P` (chữ P hoa) tự chọn cổng ngẫu nhiên. Nó **không mở gì cả**.

**Phát biểu quy tắc, tránh chữ đó:**

> **`-p` chỉ mở cửa cho máy host. Container gọi nhau đi cửa sau, dùng cổng thật bên trong.**

## Q9 ✅

`-p NGOÀI:TRONG` = `host:container`. Cùng thứ tự với `-v C:\duong\dan:/trong-container`.

---

## Q11 ✅ · Q12 ✅

`localhost` = network namespace của **chính container đó**. Mỗi container một `localhost` riêng.

`host.docker.internal` → `192.168.65.254` (IP nội bộ trỏ về máy host).

## Q13 ⚠️ — mới trả lời một nửa

Vế *"khi nào cần"* đúng. Vế *"vì sao không nên dùng trong compose production"* bỏ trống.

Đáp án: **`host.docker.internal` là tính năng của Docker Desktop, không phải của Docker.**
Production chạy trên Linux thật — ở đó tên này **không tồn tại**. Compose file dùng nó
sẽ chạy ngon trên máy dev rồi chết khi deploy: `UnknownHostException: host.docker.internal`.

*(Trên Linux có thể thêm thủ công bằng `--add-host=host.docker.internal:host-gateway`,
nhưng phải khai báo rõ — không tự có.)*

> Đúng loại lỗi khó chịu nhất: **chạy được trên máy dev, chết ở production.**

---

## Q14 ✅ · Q15 ✅ · Q16 ✅

```
$ docker exec a1 ping -c1 b1          -> ping: bad address 'b1'
$ docker network connect mang-b a1
$ docker exec a1 ping -c1 b1          -> 64 bytes from 172.21.0.2
$ docker inspect a1 --format '...'
  mang-a=172.20.0.2  mang-b=172.21.0.3     <- HAI IP
```

Container **không thuộc về một mạng** — nó **cắm vào** nhiều mạng, mỗi mạng một IP,
như máy chủ có nhiều card mạng.

Thiết kế Q16 của học viên đúng:

```
  mang-public          mang-noi-bo
  ───────────          ───────────
     nginx ──────────────  api  ────────────  db
   (1 mạng)            (CẢ 2 mạng)          (1 mạng)
```

`nginx` và `db` không chung mạng nào → nginx bị chiếm quyền cũng không chạm được database.
Phòng thủ theo tầng, và **miễn phí** — chỉ là cách khai báo mạng.

---

## Q17 ⚠️ — thiếu một vế nhỏ nhưng quan trọng

Học viên trả lời *"container có chạy, cột port không hiện gì"* — đúng.
Nhưng đề hỏi cả **đếm process nginx**, bỏ qua mất.

Con số **17 process** mới là bằng chứng mạnh: container không chỉ "Up" mà nginx
**thật sự đang phục vụ**. Nó loại bỏ giả thuyết "container chạy nhưng app chết",
để chỉ còn đúng một kết luận: vấn đề nằm ở **mạng**, không ở app.

## Q18 ✅

```
curl localhost:80 từ Windows                     -> KHÔNG tới
docker run --rm --network host alpine wget ...   -> <title>Welcome to nginx!</title>
```

## Q19 ✅ — ý đúng, diễn đạt lại cho chặt

> `--network host` luôn bind vào mạng của **máy chạy Docker daemon**.
> Trên Linux, daemon chạy **trực tiếp trên máy bạn** → "host" = máy bạn → hoạt động đúng.
> Trên Windows/macOS, daemon chạy **trong VM Linux** → "host" = VM, không phải Windows →
> bạn nằm ngoài VM nên không chạm tới.

Cùng một lệnh, cùng một hành vi — chỉ khác ở chỗ **"host" là máy nào**.

---

## Nhận xét chung

Ba câu chưa tròn đều **không phải hiểu sai cơ chế**:

- **Q8** — dùng nhầm một thuật ngữ (`expose`)
- **Q13, Q17** — bỏ sót vế sau của câu hỏi

Đọc kỹ đề là hết. Khác hẳn bài 1.2 (đoán cơ chế) và bài 1.4 (lý do đến từ trực giác).

**Q10 là lần thứ 4 học viên bắt được lỗi trong tài liệu mentor** — và khó hơn ba lần trước,
vì là lỗi logic trong một câu hỏi thuần suy luận, không có output nào để đối chiếu.
