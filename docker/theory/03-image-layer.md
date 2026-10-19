# Bài 1.3 — Image & Layer

## 0. Câu hỏi mở đầu

`docker images` báo hai image **477MB mỗi cái**. Chúng chiếm bao nhiêu đĩa?

Đáp án: **477MB + 26KB**. Không phải 954MB. Hiểu vì sao là hiểu xong bài này.

---

## 1. Layer là BẢN GHI THAY ĐỔI, không phải bản sao filesystem

Sai lầm phổ biến: tưởng mỗi layer chứa một filesystem hoàn chỉnh.
Thực tế layer chỉ ghi **những gì khác đi so với layer dưới** — giống một commit trong git.

```
$ docker history lab:dung
  0B        CMD ["node" "src/index.js"]      <- chỉ metadata
  16.4kB    COPY src ./src
  22.2MB    RUN npm install --omit=dev       <- node_modules nằm đây
  12.3kB    COPY package.json .
  8.19kB    WORKDIR /app
  0B        CMD ["node"]
  0B        ENTRYPOINT ["docker-entrypoint.sh"]
  ...                                        <- phần của image node:22-slim
```

Ba điều đọc ra ngay:

1. **`RUN npm install` là layer nặng nhất** (22.2MB) — nó tạo `node_modules`.
2. **`CMD`, `ENTRYPOINT`, `ENV`, `LABEL` đều 0 B** — chúng **không thêm file nào**,
   chỉ ghi metadata vào manifest. Nhưng `WORKDIR` lại **8.19kB** vì nó **tạo thư mục thật**.
3. **Có layer bạn không hề viết** — chúng đến từ `FROM node:22-slim`.

> **Image = một chồng layer chỉ đọc, xếp từ dưới lên.** `FROM` là tầng móng —
> nó **lấy nguyên một chồng layer có sẵn** rồi bạn xếp tiếp lên trên.

---

## 2. Vì sao 477 + 477 = 477

Layer có **ID băm từ nội dung**. Hai image có layer giống hệt → Docker lưu **một bản**,
cả hai cùng trỏ vào.

```
$ docker system df -v
REPOSITORY  TAG      SIZE    SHARED SIZE   UNIQUE SIZE
lab         dung     353MB   326.6MB       26MB
lab         sai      353MB   326.6MB       26MB
lab         zombie   477MB   477MB         26.32kB
lab         exec     477MB   477MB         13.52kB
```

Cột `SIZE` là thứ `docker images` khoe. Cột **`UNIQUE SIZE`** mới là thứ tốn thêm đĩa.

Hai image + base dùng chung:  `326.6 + 26 + 26 = 378.6MB`, không phải 706MB.

### Đây là lý do thật sự khiến Docker nhanh

| Việc | Vì sao nhanh |
|---|---|
| `docker pull` image thứ hai cùng base | Chỉ tải layer **chưa có** |
| Deploy phiên bản mới | Chỉ đẩy layer app (vài MB), không đẩy cả base |
| Chạy 20 container từ 1 image | Không nhân 20 lần dung lượng |

**Hệ quả:** 10 service cùng `FROM eclipse-temurin:21-jre` → dùng chung một bản 477MB.
Mỗi service một base khác nhau → trả tiền đĩa và băng thông cho **từng** cái.

> Chuẩn hoá base image trong cả tổ chức tiết kiệm nhiều hơn mọi thủ thuật
> tối ưu Dockerfile cộng lại.

### Layer ID băm từ CẢ CHUỖI, không phải từ riêng lệnh đó

```
layer = hash(layer cha + lệnh + nội dung thay đổi)
```

```
lab:dung :  FROM -> WORKDIR -> COPY package.json -> RUN npm install
lab:sai  :  FROM -> WORKDIR -> COPY . .          -> RUN npm install
                               ^^^^^^^^^^^^^^^ cha đã khác
```

Đo thật: hai image chỉ trùng **6/9** layer — layer `npm install` **không** dùng chung,
dù lệnh viết y hệt. Giống git: cùng nội dung file nhưng commit cha khác → hash khác.

→ Muốn nhiều image chia sẻ layer, chúng phải giống nhau **từ dòng đầu, không đứt đoạn**.
Đó là lý do các tổ chức lớn dựng **base image nội bộ** (`cty/java-base:21`).

---

## 3. Container = image + MỘT LAYER GHI MỎNG

`docker run` **không sao chép** image. Nó chồng thêm một layer ghi được lên trên:

```
    ┌─────────────────────────┐
    │  layer GHI (container)  │  <- riêng container này, mất khi docker rm
    ├─────────────────────────┤
    │  COPY src ./src         │ ┐
    │  RUN npm install        │ │  image — CHỈ ĐỌC
    │  COPY package.json .    │ │  dùng chung giữa mọi container
    │  FROM node:22-slim      │ ┘
    └─────────────────────────┘
```

**Copy-on-write:**

- **Đọc** → tìm ngược từ trên xuống, gặp ở layer nào lấy layer đó
- **Ghi** file có sẵn trong image → **chép lên layer ghi rồi mới sửa**; image không đụng tới
- **Xoá** file của image → ghi **whiteout marker**; file gốc vẫn nằm nguyên trong image

→ Container khởi động trong **mili giây** vì không có gì được sao chép, chỉ dựng thêm
một tầng rỗng.

### `docker diff` — đọc thẳng nội dung layer ghi

```
$ docker exec w1 sh -c 'echo them > /app/moi.txt; echo sua >> /app/package.json; rm -f /app/src/index.js'
$ docker diff w1
  C /app                   <- Changed: thư mục có thay đổi bên trong
  C /app/package.json      <- Changed: file của IMAGE bị sửa (copy-on-write)
  C /app/src
  D /app/src/index.js      <- Deleted: file của IMAGE bị xoá (whiteout)
  A /app/data.txt          <- Added:   file MỚI
  A /app/moi.txt
```

| Chữ | Nghĩa |
|---|---|
| **A** | **A**dded — file mới, ghi thẳng vào layer ghi |
| **C** | **C**hanged — file của image bị sửa, qua copy-on-write |
| **D** | **D**eleted — file của image bị xoá, qua whiteout marker |

`docker diff` **rỗng** = container chưa ghi gì = vẫn y hệt image. Đó là thông tin, không phải lỗi.
Đây là cách nhanh nhất trả lời *"app này lưu file ở đâu?"* khi debug.

### Xoá container hoàn tác cả những gì bạn đã xoá

```
$ docker rm -f w1 && docker run -d --name w1 lab:dung sleep 300

$ docker exec w1 cat /app/data.txt
  No such file or directory       <- file THÊM VÀO: mất

$ docker exec w1 ls /app/src/
  index.js                        <- file đã XOÁ: SỐNG LẠI
```

> **Container là một LẦN CHẠY, không phải một máy chủ nhỏ.**
> Mọi thứ nó ghi ra đều mất, trừ khi bạn chủ động đưa dữ liệu ra ngoài layer ghi.

---

## 4. Cache — thứ tự dòng quyết định tốc độ build

Trước mỗi bước Docker hỏi: *"tôi đã từng làm đúng việc này trên đúng layer này chưa?"*

| Chỉ thị | Cache hỏng khi |
|---|---|
| `RUN` | **Chuỗi lệnh** thay đổi (kể cả thêm một dấu cách) |
| `COPY` / `ADD` | **Nội dung file** thay đổi (so bằng checksum) |
| `ENV`, `WORKDIR`, `LABEL` | Giá trị thay đổi |
| *comment* | **Không bao giờ** — parser loại bỏ trước khi tính hash |

**Quy tắc quan trọng nhất:**

> Một layer hỏng cache → **mọi layer phía trên nó cũng hỏng**, dây chuyền.

```
   COPY src ./src          <- TRÊN  (viết sau trong file)
   RUN npm install
   COPY package.json .
   FROM node:22-slim       <- DƯỚI  (móng, viết đầu file)
```

Cache hỏng lan **từ dưới lên trên** — móng đổi thì mọi tầng trên phải xây lại.

### Đo thật — hai Dockerfile y hệt nhau, khác mỗi thứ tự

```dockerfile
# ❌ SAI                          # ✅ ĐÚNG
FROM node:22-slim                 FROM node:22-slim
WORKDIR /app                      WORKDIR /app
COPY . .                          COPY package.json .
RUN npm install --omit=dev        RUN npm install --omit=dev
CMD [...]                         COPY src ./src
                                  CMD [...]
```

Sửa **một dòng** trong `src/index.js` rồi build lại:

```
SAI  : 3898 ms
DUNG :  975 ms        <- nhanh gấp 4 lần
```

```
❌ SAI                              ✅ ĐÚNG
  WORKDIR /app          CACHED        WORKDIR /app           CACHED
  COPY . .              chạy lại      COPY package.json .    CACHED
  RUN npm install       CHẠY LẠI      RUN npm install        CACHED  <- tiết kiệm ở đây
                                      COPY src ./src         chạy lại (rẻ, 16KB)
```

**Vì sao bản SAI chạy lại `npm install` dù `package.json` không đổi?**
Vì `COPY . .` copy **cả thư mục** → sửa `src/index.js` là nội dung `.` đổi → layer đó hỏng
→ `RUN npm install` nằm **phía trên** nó nên hỏng theo. Docker không biết `npm install`
chỉ phụ thuộc `package.json`.

> **Nguyên tắc vàng** (giống hệt buổi Vite):
> **Thứ ổn định đặt dưới. Thứ hay đổi đặt trên.**
> Dependency đổi vài tuần một lần → dưới. Code đổi vài phút một lần → trên.

⚠️ Hệ quả: **đặt `ENV` hay đổi ở gần đầu Dockerfile là tự bắn vào chân** —
sửa một biến là build lại từ đầu. Biến hay đổi đặt càng gần cuối càng tốt,
hoặc truyền bằng `-e` lúc `docker run`.

---

## 5. Bẫy `apt-get update` — cache dùng lại QUÁ TỐT

```dockerfile
RUN apt-get update
RUN apt-get install -y curl
```

```
Ngày 1:  apt-get update        -> chạy, tải danh sách gói, LƯU CACHE
         apt-get install curl  -> cài curl 8.5

Ngày 60: apt-get update        -> CACHED (chuỗi lệnh không đổi) -> KHÔNG chạy
         apt-get install nginx -> lệnh mới -> chạy thật
                               -> nhưng dùng DANH SÁCH GÓI CŨ 60 NGÀY
                               -> "Version not found", hoặc cài bản dính CVE
```

Docker chỉ so chuỗi lệnh; nó không biết danh sách gói trên internet đã đổi.

**Sửa — gộp vào MỘT `RUN`:**

```dockerfile
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*
```

- gộp `update` + `install` → đổi gói là cả hai cùng chạy lại
- `--no-install-recommends` → không kéo hàng chục gói thừa
- `rm -rf` **cùng layer** mới xoá được thật

> **Lệnh nào có kết quả là đầu vào của lệnh kia thì phải nằm chung một `RUN`.**

---

## 6. Maven cần HAI lần gọi (Spring Boot)

`npm install` chỉ đọc `package.json` → một lệnh là đủ.
`mvn package` làm **hai việc trong một**: tải dependency **và** biên dịch source.

❌ Sai — và **hỏng im lặng**:
```dockerfile
COPY pom.xml .
RUN mvn clean package -DskipTests     # chạy khi CHƯA CÓ src/
COPY src ./src
```

Chạy thử với Maven 3.9.16:
```
exit code = 0                      <- THÀNH CÔNG
target/app-1.0.jar  1131 bytes     <- jar RỖNG
```
Maven không báo lỗi, Docker build cũng xong. Đến lúc chạy mới chết:
`no main manifest attribute`.

✅ Đúng — tách thành hai lệnh:
```dockerfile
FROM eclipse-temurin:21-jdk
WORKDIR /app

COPY pom.xml .
RUN mvn dependency:go-offline -B        # ① CHỈ tải dependency — cache đứng đây

COPY src ./src                          # ② source đổi mới hỏng từ dòng này
RUN mvn clean package -DskipTests -o

CMD ["java", "-jar", "target/app.jar"]
```

| Sửa gì | Chạy lại cái gì |
|---|---|
| Một dòng Java | `COPY src` + `mvn package` → **~20 giây** |
| Thêm dependency vào `pom.xml` | Từ `COPY pom.xml` → tải lại → ~3 phút |

`-o` (offline) ở bước ② buộc Maven dùng kho đã tải ở bước ①.

---

## 7. Khi nào ĐỪNG tối ưu layer

- **Ít layer hơn không phải lúc nào cũng tốt.** Gộp mọi `RUN` thành một dòng khổng lồ
  làm cache mất tác dụng — sửa gì cũng build lại từ đầu. Chỉ gộp khi các lệnh
  **thuộc cùng một đơn vị công việc**.
- **Đừng tối ưu image chạy một lần rồi bỏ** (job CI, script migrate).
- **Đừng đánh đổi tính rõ ràng lấy 5MB.**
- **Cache chỉ nằm trên máy build.** CI mỗi lần một runner mới → cache trống →
  tối ưu thứ tự không giúp gì, trừ khi bật cache qua registry (`--cache-from`, buổi 2).

---

## 8. Cần nhớ nguyên văn

1. **Layer là bản ghi thay đổi**, không phải bản sao filesystem. Image = chồng layer chỉ đọc.
2. **Layer ID băm từ cả chuỗi** (cha + lệnh + nội dung) → cùng lệnh mà khác cha thì khác layer.
3. **Layer dùng chung được** → hai image 477MB có thể chỉ tốn 477MB đĩa.
4. **Container = image + một layer ghi mỏng.** `docker rm` mất sạch layer đó —
   kể cả hoàn tác những gì đã xoá.
5. **Cache hỏng ở một layer → mọi layer trên nó hỏng theo.**
6. **Ổn định đặt dưới, hay đổi đặt trên.** Đây là toàn bộ nghệ thuật viết Dockerfile nhanh.
7. **Lệnh phụ thuộc nhau phải nằm chung một `RUN`** (`apt-get update && install && rm`).

---

## 9. ⚠️ Bổ sung (2026-10-19) — `.dockerignore` quan trọng khi nào

Bài khảo sát đầu khoá đo được `62.93MB → 82B` khi thêm `.dockerignore`.
Số đó **đúng**, nhưng chỉ đúng cho Dockerfile dùng `COPY . .`. Kiểm lại cả hai trường hợp:

```
Dockerfile dùng  COPY . .
  KHÔNG .dockerignore : transferring context: 41.95MB  (2.7s)
  CÓ    .dockerignore : transferring context:    163B

Dockerfile dùng  COPY package.json .  +  COPY src ./src
  KHÔNG .dockerignore : transferring context: 88B
  CÓ    .dockerignore : transferring context: 88B        <- GIỐNG HỆT
```

Và `node_modules` giả 40MB **không hề lọt vào image** ở trường hợp sau:

```
$ docker run --rm lab:khong ls /app
  package-lock.json  package.json  src
```

> **BuildKit chỉ gửi những file mà Dockerfile thực sự tham chiếu.**
> `.dockerignore` quan trọng khi bạn `COPY . .`. Nếu Dockerfile chỉ COPY đúng
> đường dẫn cần, BuildKit đã tự lọc rồi.
>
> **Vẫn nên giữ `.dockerignore`** — như lớp bảo hiểm. Ngày nào đó ai đó thêm
> `COPY . .`, nó cứu bạn khỏi việc đẩy `.git` và `.env` vào image.

*(Phát hiện khi chấm bài 1.6 Q14 — đề bài gốc của mentor đặt sai giả định.
Chi tiết: [practice/step-06-dockerfile-toolbox/DAP-AN.md](../practice/step-06-dockerfile-toolbox/DAP-AN.md))*
