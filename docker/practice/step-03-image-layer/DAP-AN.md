# Đáp án & chấm bài 1.3 — Image & layer

Bài làm: [tra_loi.txt](tra_loi.txt) · Ngày chấm: 2026-09-14

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 | Q8 | Q9 | Q10 | Q11 | Q12 | Q13 | Q14 | Q15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ | ✅ | ✅ | ➖ | ⚠️ | ➖ | ➖ | ➖ |

**9/12 câu đã làm đúng.** Bài 5 (Q13–Q15) chưa làm.

---

## Q1 ✅

`RUN npm install --omit=dev` — **22.2MB**. Layer nặng nhất vì nó tạo `node_modules`.

## Q2 ✅ — đếm đúng, kiểm chứng lại

```
0B  <- CMD ["node" "src/index.js"]
0B  <- CMD ["node"]
0B  <- ENTRYPOINT ["docker-entrypoint.sh"]
0B  <- ENV YARN_VERSION=1.22.22
0B  <- ENV NODE_VERSION=22.23.2
TONG = 5
```

Đúng **5 layer**, đúng 3 chỉ thị `CMD`/`ENTRYPOINT`/`ENV`.

Chỉnh lại cách diễn đạt: không phải "không liên quan đến thực thi" — mà là chúng
**không thêm file nào vào filesystem**. Chúng chỉ ghi **metadata** vào manifest của image:
"khi chạy thì gọi lệnh này", "đặt biến này". Không có file → 0 byte.

`WORKDIR /app` thì lại **8.19kB** chứ không 0B — vì nó **tạo thư mục thật**.

## Q3 ✅

Đúng — chúng đến từ `FROM node:22-slim`. Không cần "đoán": `docker history node:22-slim`
là thấy y hệt những dòng đó.

> `FROM` không phải "khai báo ngôn ngữ". Nó là **lấy nguyên một chồng layer có sẵn
> làm móng**, rồi bạn xếp tiếp lên trên.

## Q4 ✅

353MB mỗi cái, cộng lại 706MB.

## Q5 ✅ — tính đúng

```
326.6 (shared, đếm MỘT lần) + 26 + 26 (unique mỗi image) = 378.6MB
```

Tiết kiệm **327MB** so với con số 706MB mà `docker images` khoe.

---

## Q6 ❌ — câu duy nhất sai, và sai ở chỗ đáng giá

Học viên viết: phần chung 326.6MB gồm `FROM node:22-slim`, `WORKDIR /app`
**và `RUN npm install`**.

Kiểm chứng bằng digest của từng layer:

```
lab:dung có 9 layer
lab:sai  có 8 layer
layer TRÙNG nhau: 6          <- chỉ 6, không phải 7
```

3 layer trên cùng của hai image **hoàn toàn khác digest**:

```
lab:dung  ... 3c64fdef  da2054e9  2aed3a8f
lab:sai   ... c7e623cf  1360112e  15debf0e      <- không trùng dòng nào
```

Phép tính cũng chỉ ra điều đó: `353 - 326.6 = 26.4MB` **unique**, mà riêng
`npm install` đã 22.2MB. Nếu `npm install` được dùng chung thì unique phải còn ~4MB.

### Vì sao `npm install` không dùng chung, dù lệnh giống hệt nhau?

> **Layer ID được băm từ CẢ CHUỖI, không phải từ riêng lệnh đó.**
> Layer = `hash(layer cha + lệnh + nội dung thay đổi)`.

```
lab:dung :  FROM -> WORKDIR -> COPY package.json -> RUN npm install
lab:sai  :  FROM -> WORKDIR -> COPY . .          -> RUN npm install
                               ^^^^^^^^^^^^^^^ cha đã khác nhau
```

Cha khác → con khác, **dù lệnh viết y hệt**. Giống git: cùng một nội dung file
nhưng commit cha khác nhau thì ra hai commit hash khác nhau.

**Hệ quả thực dụng:** muốn nhiều image dùng chung layer, chúng phải giống nhau
**từ dòng đầu tiên trở đi, không đứt đoạn**. Chỉ cần lệch một dòng ở giữa là
từ đó trở lên không chia sẻ được nữa.

Đó là lý do các tổ chức lớn dựng **base image nội bộ** (`cty/java-base:21`) —
để mọi service chia sẻ chung một khối layer thật lớn.

---

## Q7 ✅

```
lab:sai  : 4.756 s
lab:dung : 1.028 s      -> nhanh ~4.6 lần
```

Khớp với số mentor đo (3.9s / 0.98s).

## Q8 ✅ — bảng đúng hoàn toàn

| Bước | `Dockerfile.sai` | `Dockerfile.dung` |
|---|---|---|
| `WORKDIR /app` | CACHED | CACHED |
| `COPY ...` đầu tiên | chạy lại | CACHED |
| `RUN npm install` | **chạy lại** | **CACHED** |
| `COPY src ./src` | *(không có)* | chạy lại |

## Q9 ✅ — giải thích chuẩn

> *"dồn nội dung cả source trong 1 lệnh COPY, nên khi nội dung trong source thay đổi
> bất kể ở đâu thì sẽ chạy lại layer này, sau đó sẽ phải chạy lại các layer dưới"*

Đúng cơ chế. Chỉnh **một từ**: là các layer **SAU** nó (phía **trên** trong chồng layer),
không phải "dưới".

Quy ước hướng dễ lẫn — nhớ thế này:

```
   COPY src ./src          <- TRÊN  (viết sau trong file)
   RUN npm install
   COPY package.json .
   FROM node:22-slim       <- DƯỚI  (móng, viết đầu file)
```

Cache hỏng thì lan **từ dưới lên trên** — móng đổi, mọi tầng trên phải xây lại.

## Q10 ✅ — đúng cả 5, kể cả câu bẫy

| Thay đổi | Hỏng từ đâu | |
|---|---|---|
| a) Sửa `src/index.js` | từ `COPY src` (bản đúng) / `COPY . .` (bản sai) | ✅ |
| b) Thêm dependency vào `package.json` | từ `COPY package.json` → kéo theo `npm install` | ✅ |
| c) Đổi `node:22-slim` → `node:22-alpine` | **hỏng từ đầu**, toàn bộ | ✅ |
| d) Thêm `ENV TZ=...` ngay sau `FROM` | mọi layer sau dòng đó | ✅ |
| e) Đổi comment `# abc` → `# xyz` | **không ảnh hưởng** | ✅ |

Câu (e) là bẫy và học viên trả lời đúng: comment bị parser **loại bỏ** trước khi
tính hash, nên không nằm trong công thức cache.

⚠️ Nhưng (d) có hệ quả thực dụng đáng nhớ: **đặt `ENV` hay đổi ở gần đầu Dockerfile
là tự bắn vào chân** — sửa một biến là build lại từ đầu. Biến hay đổi phải đặt
**càng gần cuối càng tốt**, hoặc truyền bằng `-e` lúc `docker run` thay vì `ENV`.

---

## Q11 ➖ — chưa trả lời. Bẫy `apt-get` kinh điển

```dockerfile
FROM ubuntu:24.04
RUN apt-get update
RUN apt-get install -y curl
```

Vấn đề **ngược với trực giác**: không phải "luôn phá cache", mà là **cache dùng lại
quá tốt, đến mức sai**.

```
Ngày 1:  RUN apt-get update       -> chạy, tải danh sách gói ngày 1, LƯU CACHE
         RUN apt-get install curl -> cài curl 8.5

Ngày 60: RUN apt-get update       -> CACHED (chuỗi lệnh không đổi!) -> KHÔNG chạy
         RUN apt-get install nginx -> lệnh MỚI -> chạy thật
                                   -> nhưng dùng danh sách gói CŨ 60 NGÀY
                                   -> E: Version '...' not found  HOẶC cài bản dính CVE
```

Docker chỉ so **chuỗi lệnh**. `apt-get update` vẫn là `apt-get update` → dùng lại cache.
Nó không biết danh sách gói trên internet đã đổi. Gọi là **cache-bust mismatch**.

**Sửa: gộp vào MỘT `RUN`** — để hai lệnh trở thành một đơn vị cache:

```dockerfile
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*
```

Ba thứ trong một dòng, mỗi thứ một lý do:
- gộp `update` + `install` → đổi gói là cả hai cùng chạy lại
- `--no-install-recommends` → không kéo theo hàng chục gói không cần
- `rm -rf /var/lib/apt/lists/*` → **cùng layer** mới xoá được thật
  (nhớ bài khảo sát: xoá ở layer sau không làm image nhỏ đi)

> Quy tắc chung: **những lệnh mà kết quả của lệnh này là đầu vào của lệnh kia
> phải nằm trong cùng một `RUN`.**

---

## Q12 ⚠️ — chẩn đoán đúng, bản sửa hỏng (và hỏng **im lặng**)

Học viên chỉ đúng thủ phạm: `COPY . .`. Nhưng bản sửa:

```dockerfile
COPY pom.xml .
RUN mvn clean package -DskipTests     # <- chạy KHI CHƯA CÓ src/
COPY ./src/main/java/ .
```

Chạy thử `mvn package` khi chưa có `src/` (Maven 3.9.16 trên máy):

```
exit code = 0                      <- THÀNH CÔNG
target/app-1.0.jar  1131 bytes     <- jar RỖNG, không có class nào
```

**Maven không báo lỗi.** Nó build xong, tạo một file jar 1KB không chứa gì.
Docker build cũng thành công. Image tạo ra "sạch sẽ". Đến khi chạy mới chết:

```
no main manifest attribute, in target/app.jar
```

Đây là loại lỗi tệ nhất — **thất bại im lặng ở lúc build, phát nổ ở lúc chạy**.

Còn hai lỗi nữa trong bản sửa:
- `COPY ./src/main/java/ .` đổ file `.java` thẳng vào `/app`, sai cấu trúc thư mục Maven
- `COPY` đặt **sau** `RUN package` → jar không bao giờ được build lại từ source mới

### Vì sao Maven cần **HAI** lần gọi

`npm install` chỉ đọc `package.json` → một lệnh là đủ.
`mvn package` làm **hai việc trong một**: tải dependency **và** biên dịch source.
Muốn tách cache, phải tách thành hai lệnh:

```dockerfile
FROM eclipse-temurin:21-jdk
WORKDIR /app

COPY pom.xml .
RUN mvn dependency:go-offline -B        # ① CHỈ tải dependency — cache ở đây

COPY src ./src                          # ② source đổi thì mới hỏng từ dòng này
RUN mvn clean package -DskipTests -o

CMD ["java", "-jar", "target/app.jar"]
```

| Sửa gì | Điều gì chạy lại |
|---|---|
| Một dòng Java | Chỉ `COPY src` + `mvn package` → ~20s |
| Thêm dependency vào `pom.xml` | Từ `COPY pom.xml` → tải lại → ~3 phút |

Từ **3 phút mỗi lần** xuống **~20 giây**, và chỉ trả giá 3 phút khi thật sự đổi dependency.

`-o` (offline) ở bước ② buộc Maven dùng lại kho đã tải ở bước ①, không lén ra mạng.

*(Buổi 2 sẽ nâng tiếp: multi-stage để image cuối chỉ chứa JRE + jar, bỏ hẳn JDK và
kho `.m2` — giảm từ ~700MB xuống ~200MB.)*

---

## Q13 ⚠️ — "không thấy in ra gì" là do container CHƯA ghi gì

Học viên báo `docker diff w1` không in ra gì. Chạy lại đúng thứ tự:

```
$ docker exec w1 sh -c 'echo "du lieu quan trong" > /app/data.txt'
$ docker diff w1
  C /app
  A /app/data.txt          <- CÓ in ra
```

Còn container chưa ghi gì thì diff **rỗng thật**:

```
$ docker run -d --name w2 lab:dung sleep 300
$ docker diff w2
  (0 dòng)
```

→ Nhiều khả năng học viên chạy `docker diff` **trước** `docker exec`, hoặc chạy nhầm trên `w2`.

**Và output rỗng là một thông tin, không phải lỗi:**

> `docker diff` rỗng = container **chưa ghi gì** vào layer ghi = nó vẫn giống hệt image.

### Ba chữ cái

Tạo đủ cả ba loại thay đổi:

```
$ docker exec w1 sh -c 'echo them > /app/moi.txt; echo sua >> /app/package.json; rm -f /app/src/index.js'
$ docker diff w1
  C /app                   <- Changed: thư mục có thay đổi bên trong
  C /app/package.json      <- Changed: file của IMAGE bị sửa (copy-on-write)
  C /app/src
  D /app/src/index.js      <- Deleted: file của IMAGE bị xoá (whiteout marker)
  A /app/data.txt          <- Added:   file MỚI, image không có
  A /app/moi.txt
```

| Chữ | Nghĩa | Cơ chế bên dưới |
|---|---|---|
| **A** | **A**dded — file mới | Ghi thẳng vào layer ghi |
| **C** | **C**hanged — file của image bị sửa | **Copy-on-write**: chép file từ image lên layer ghi rồi mới sửa |
| **D** | **D**eleted — file của image bị xoá | Ghi **whiteout marker**, file gốc trong image vẫn nguyên |

> `docker diff` chính là **đọc thẳng nội dung của layer ghi**. Nó là cách nhanh nhất
> để biết một container đã ghi cái gì ra ngoài — hữu ích khi debug "app này lưu file ở đâu?"

---

## Q14 ✅

`w2` **không** đọc được `data.txt`:

```
cat: /app/data.txt: No such file or directory
```

Hai container:

| | Dùng chung | Riêng mỗi cái |
|---|---|---|
| | **Toàn bộ layer image** (chỉ đọc) — cùng `Image` ID `134e0e13...` | **Layer ghi** của riêng nó |

Đó là lý do chạy 20 container từ 1 image không tốn 20 lần dung lượng: 20 layer ghi rỗng
chồng lên **một** bản image duy nhất.

---

## Q15 ✅ — đúng, nhưng còn một nửa sự thật thú vị hơn

Học viên trả lời "không đọc lại được" — đúng. Nhưng thử thêm một bước nữa:

```
$ docker rm -f w1 && docker run -d --name w1 lab:dung sleep 300

$ docker exec w1 cat /app/data.txt
  cat: /app/data.txt: No such file or directory     <- file THÊM VÀO: mất

$ docker exec w1 ls /app/src/
  index.js                                          <- file đã XOÁ: SỐNG LẠI
```

**Xoá container không chỉ làm mất dữ liệu mới — nó còn hoàn tác cả những gì bạn đã xoá.**

Vì mọi thao tác ghi/xoá chỉ tồn tại trong **layer ghi**. `docker rm` vứt layer đó đi,
image bên dưới **chưa bao giờ bị đụng tới**.

> **Container là thứ dùng một lần (ephemeral).** Không phải "máy chủ nhỏ" —
> mà là một **lần chạy**. Mọi thứ nó ghi ra đều mất, trừ khi bạn chủ động
> đưa dữ liệu ra ngoài layer ghi.

### Đây chính là vấn đề bài 1.4 giải quyết

| Cần gì | Vì sao layer ghi không làm được |
|---|---|
| Dữ liệu Postgres sống qua `docker rm` | Layer ghi chết theo container |
| Log giữ lại sau khi container chết | Như trên |
| Sửa code trên máy → container thấy ngay | Layer ghi chỉ nhận lệnh từ bên trong container |
| 2 container đọc chung một thư mục | Mỗi container có layer ghi **riêng**, không thấy nhau |

→ **Volume** và **bind mount**: đường ống chọc thủng lớp layer, nối thẳng ra ngoài.

*(Và đây cũng là lời giải cho lỗ hổng số 1 ở buổi nginx: "sửa file mà web không đổi
— hoá ra container mount thư mục khác".)*
