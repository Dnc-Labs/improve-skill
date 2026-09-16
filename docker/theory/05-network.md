# Bài 1.5 — Network

> Tám thí nghiệm trong bài này đã được **chạy thật** trên máy học viên
> (Windows 11 + Docker Desktop + WSL2) trước khi viết. Mọi output là kết quả thật.

## 0. Vấn đề

Spring Boot cần gọi Postgres. Hai container riêng. Điền gì vào connection string?

---

## 1. Bridge mặc định: thông nhau nhưng KHÔNG gọi được tên

```
$ docker run -d --name n1 alpine sleep 300
$ docker run -d --name n2 alpine sleep 300

$ docker exec n1 ping -c1 n2
  ping: bad address 'n2'                                   <- THẤT BẠI

$ docker inspect n2 --format '...IPAddress'   ->  172.17.0.4
$ docker exec n1 ping -c1 172.17.0.4
  64 bytes from 172.17.0.4: seq=0 ttl=64 time=5.508 ms     <- THÀNH CÔNG
```

Hai container **thông nhau hoàn hảo**. Thứ thiếu không phải kết nối — mà là **DNS**.

> Mạng `bridge` mặc định **không có DNS nội bộ**. Container chỉ biết IP của nhau.

Và IP thì không xài được thật: Docker cấp động, container restart là đổi.
Không thể viết `172.17.0.4` vào `application.yml`.

---

## 2. Mạng tự tạo — chỉ khác một cờ, được thêm DNS

```
$ docker network create mang-rieng
$ docker run -d --name m1 --network mang-rieng alpine sleep 300
$ docker run -d --name m2 --network mang-rieng alpine sleep 300

$ docker exec m1 ping -c1 m2
  64 bytes from 172.19.0.3: seq=0 ttl=64 time=0.574 ms     <- CHẠY

$ docker exec m1 nslookup m2
  Server:  127.0.0.11          <- DNS nội bộ của Docker
  Address: 127.0.0.11:53
  Name:    m2
  Address: 172.19.0.3
```

Docker cắm sẵn một **DNS server nội bộ** ở `127.0.0.11` cho mọi mạng do bạn tạo,
phân giải **tên container → IP hiện tại**. Nó nằm trong `/etc/resolv.conf` của container.

> Debug lỗi DNS trong Docker: kiểm tra `127.0.0.11:53` là bước đầu tiên.

**Vì sao quan trọng hơn vẻ ngoài:** `m2` chết, chạy lại, IP đổi từ `.3` sang `.7` —
code trong `m1` **không phải sửa gì**. Tên container là **địa chỉ ổn định**,
IP thành chi tiết bạn không cần biết.

> **Quy tắc:** luôn tạo mạng riêng cho mỗi hệ thống. Đừng dùng bridge mặc định.
> `docker compose` tự làm việc này — đó là lý do trong compose gọi `db:5432` là chạy ngay.

---

## 3. 🔴 Hai cái bẫy NGƯỢC NHAU về cổng

Cùng một container nginx publish `-p 8080:80`:

```
Gọi từ đâu          Địa chỉ                   Kết quả
────────────────────────────────────────────────────────────────────────
container caller    http://web:80          -> <title>Welcome to nginx!</title>  ✅
container caller    http://web:8080        -> THẤT BẠI                          ❌
máy host (Windows)  http://localhost:8080  -> <title>Welcome to nginx!</title>  ✅
máy host (Windows)  http://localhost:80    -> THẤT BẠI                          ❌
```

**Hai dòng đầu và hai dòng cuối ngược nhau hoàn toàn.**

> **`-p` chỉ mở cửa cho MÁY HOST. Container nói chuyện với nhau đi cửa sau,
> dùng cổng THẬT bên trong.**

```
   Windows                 │  mạng mang-rieng
   ───────────             │  ─────────────────────────
   localhost:8080 ─────────┼─► web:80  ◄──── caller gọi thẳng web:80
              (cửa -p)     │      ▲
                           │      └─ cổng thật, luôn là 80
```

`8080` **chỉ tồn tại ở phía Windows**. Bên trong mạng Docker không ai biết tới nó.

**Mẹo nhớ `-p 8080:80`:** đọc từ **ngoài vào trong** — `NGOÀI:TRONG` = `host:container`.
Cùng thứ tự với `-v C:\duong\dan:/trong-container` ở bài 1.4.

### ⚠️ `EXPOSE` KHÔNG mở cổng

Nhầm lẫn rất phổ biến. Kiểm chứng:

```dockerfile
FROM nginx:alpine
EXPOSE 80
```
```
$ docker run -d --name ex1 lab:expose        # KHÔNG có -p
$ docker ps
  Ports: [80/tcp]                   <- CÓ hiện (gây hiểu nhầm)
$ docker exec ex1 sh -c 'ps aux | grep -c "[n]ginx"'
  17                                <- nginx đang chạy thật
$ curl http://localhost:80          # từ Windows
  KHÔNG TỚI ĐƯỢC
```

| | `EXPOSE 80` (Dockerfile) | `-p 8080:80` (docker run) |
|---|---|---|
| Làm gì | **Chỉ là tài liệu** | **Thật sự mở cửa** |
| Có mở cổng không | ❌ **Không** | ✅ Có |
| Hiện trong `docker ps` | Có | Có |

`EXPOSE` chỉ để người đọc Dockerfile biết nên publish cổng nào, và để
`docker run -P` (P hoa) tự chọn cổng ngẫu nhiên.

### Hệ quả thực tế

```yaml
# ❌ SAI — Spring Boot trong container
spring.datasource.url: jdbc:postgresql://localhost:5433/mydb
```

Hai lỗi:
1. **`localhost`** — trong container, `localhost` là **chính container đó** (mục 4).
2. **`5433`** là cổng đã publish — **không dùng được từ container khác**.

```yaml
# ✅ ĐÚNG
spring.datasource.url: jdbc:postgresql://db:5432/mydb
#                                        ^^  ^^^^
#                                        │   cổng THẬT của Postgres
#                                        tên container / tên service trong compose
```

---

## 4. `localhost` và `host.docker.internal`

```
$ docker exec caller wget -qO- http://localhost:80
  THẤT BẠI          <- nginx chạy ở container `web`, không phải ở `caller`
```

`localhost` là **network namespace của chính container đó** (nhớ `net` namespace, bài 1.1).
Mỗi container có `localhost` riêng biệt.

Gọi ngược ra **máy host**:

```
$ docker exec caller wget -qO- http://host.docker.internal:8080
  <title>Welcome to nginx!</title>

$ docker exec caller nslookup host.docker.internal
  Address: 192.168.65.254
```

**Khi nào dùng:** container cần gọi thứ chạy **trực tiếp trên máy bạn** —
database cài trên Windows, API đang debug trong IntelliJ, Vite dev server ở `localhost:3000`.

**Khi nào ĐỪNG dùng:**

- **Không bao giờ đưa vào compose file của production.** `host.docker.internal` là
  tính năng của **Docker Desktop**, không phải của Docker. Trên Linux (nơi production chạy)
  nó **không tồn tại** → `UnknownHostException`. Chạy ngon trên máy dev, chết khi deploy.
  *(Linux có thể thêm thủ công: `--add-host=host.docker.internal:host-gateway`.)*
- Nếu hai thứ đều là container thì dùng tên container. Đi vòng qua host chậm hơn và thừa.

> 💡 Đây là lời giải cho lỗ hổng từ buổi nginx: *"dùng `host.docker.internal` mà không rõ vì sao"*.
> Lúc đó backend Node chạy **trên máy**, nginx chạy **trong container**.
> Nếu cả hai cùng là container, chỉ cần tên container.

---

## 5. Cô lập mạng

```
$ docker network create mang-a; docker network create mang-b
$ docker run -d --name a1 --network mang-a alpine sleep 300
$ docker run -d --name b1 --network mang-b alpine sleep 300

$ docker exec a1 ping -c1 b1
  ping: bad address 'b1'                   <- KHÔNG THẤY NHAU

$ docker network connect mang-b a1
$ docker exec a1 ping -c1 b1
  64 bytes from 172.21.0.2                 <- GIỜ THẤY

$ docker inspect a1 --format '...'
  mang-a=172.20.0.2  mang-b=172.21.0.3     <- HAI IP
```

Container **không thuộc về một mạng** — nó **cắm vào** nhiều mạng, mỗi mạng một IP,
như máy chủ có nhiều card mạng.

**Kiến trúc 3 tầng:**

```
  mang-public          mang-noi-bo
  ───────────          ───────────
     nginx ──────────────  api  ────────────  db
   (1 mạng)            (CẢ 2 mạng)          (1 mạng)
```

`nginx` và `db` **không chung mạng nào** → nginx bị chiếm quyền cũng **không chạm được
database**. Phòng thủ theo tầng, và **miễn phí** — chỉ là cách khai báo mạng.

---

## 6. `--network host` — cái bẫy riêng của Windows/macOS

Trên Linux, `--network host` bỏ hẳn network namespace: container dùng chung mạng với host,
không NAT, không cần `-p`.

Trên Windows:

```
$ docker run -d --name hostnet --network host nginx:alpine
$ docker ps --filter name=hostnet
  Up 2 seconds   ports: []              <- chạy, không port nào

$ docker exec hostnet ps aux | grep -c nginx
  17                                    <- nginx THẬT SỰ đang chạy

$ curl http://localhost:80              # từ Windows
  THẤT BẠI                              <- không tới được

$ docker run --rm --network host alpine wget -qO- http://localhost:80
  <title>Welcome to nginx!</title>      <- container khác thì TỚI ĐƯỢC
```

**Container chạy hoàn hảo. Windows không thấy gì. Không có lỗi nào được in ra.**

> `--network host` luôn bind vào mạng của **máy chạy Docker daemon**.
> Trên Linux, daemon chạy **trực tiếp trên máy bạn** → "host" = máy bạn → đúng như mong đợi.
> Trên Windows/macOS, daemon chạy **trong VM Linux** → "host" = VM →
> bạn nằm ngoài VM nên không chạm tới.

Cùng một lệnh, cùng một hành vi — chỉ khác **"host" là máy nào**.

**→ Trên Windows/macOS: dùng `-p`, đừng dùng `--network host`.**
Docker Desktop có bật được host networking trong Settings nhưng mặc định tắt,
và không nên phụ thuộc vào nó.

---

## 7. Cần nhớ nguyên văn

1. **Bridge mặc định không có DNS.** Luôn `docker network create` mạng riêng.
2. **Tên container = địa chỉ ổn định.** IP đổi, tên thì không. DNS nội bộ ở `127.0.0.11`.
3. **`-p NGOÀI:TRONG` chỉ mở cửa cho host.** Container gọi nhau dùng **cổng thật bên trong**.
4. **`EXPOSE` không mở cổng** — chỉ là tài liệu. Chỉ `-p` mới mở.
5. **`localhost` trong container là chính nó** — không phải máy bạn, không phải container khác.
6. **`host.docker.internal` chỉ có trên Docker Desktop.** Đừng đưa vào compose production.
7. **Container cắm được nhiều mạng.** Đó là cách cô lập `db` khỏi `nginx`, miễn phí.
8. **`--network host` bind vào máy chạy daemon** — trên Windows là VM, không phải Windows.
