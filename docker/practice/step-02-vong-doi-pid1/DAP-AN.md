# Đáp án & chấm bài 1.2 — Vòng đời container & PID 1

Bài làm: [Tra_loi.txt](Tra_loi.txt) · Ngày chấm: 2026-09-14

| | Q1 | Q2 | Q3 | Q4 | Q5 | Q6 | Q7 |
|---|---|---|---|---|---|---|---|
| | ✅ | ⚠️ | ⚠️* | ✅ | ✅ | ⚠️ | ➖ |

<sub>* Q2 và Q3 bị ảnh hưởng bởi **đề sai của mentor** — không tính là lỗi học viên.</sub>

---

## 🔴 Đính chính: đề Bài 2 bản đầu ra sai

Đề cũ dùng `sleep` để so sánh shell form và exec form, ngụ ý `exec` sẽ làm container
dừng nhanh hơn. **Sai.** Đo lại:

```
t1  sh -c 'sleep 600'         -> 10366 ms,  Exit=137
t2  sh -c 'exec sleep 600'    -> 10445 ms,  Exit=137     # GIỐNG HỆT
```

### Graceful shutdown cần HAI điều kiện — `exec` chỉ lo được một

| | Điều kiện | Ai lo |
|---|---|---|
| ① | SIGTERM phải **đến đúng** process của app | `exec` / exec form |
| ② | Process đó phải **biết xử lý** SIGTERM | **Chính chương trình** |

`sleep` thoả ① nhưng trượt ②. Cộng với quy tắc PID 1 từ bài 1.1:

> PID 1 nhận signal **không có handler** → kernel **vứt bỏ**.

→ `exec sleep 600` còn tệ hơn: signal tới đúng địa chỉ rồi bị ném vào sọt rác.

### Bằng chứng ngược: bỏ `exec` vẫn nhanh, nếu CÓ handler

```
sh -c 'trap "echo BAT DUOC SIGTERM; exit 143" TERM; sleep 600 & wait'
  -> 363 ms,  Exit=143,  log in "BAT DUOC SIGTERM"
```

PID 1 vẫn là `sh`, không dùng `exec`, mà vẫn dừng tử tế — vì có `trap`.

> **`exec` không làm chương trình biết xử lý signal. Nó chỉ đảm bảo signal đến đúng chỗ.**

### Vì sao với Java thì exec form lại quan trọng thật

JVM **có sẵn** SIGTERM handler — đó chính là cơ chế chạy shutdown hook. JVM thoả ② từ đầu,
chỉ thiếu ①. Exec form cấp cho nó ①.

App Java thật (có shutdown hook, giống `@PreDestroy`):

```
SHELL form   CMD java App
   PID 1  /bin/sh -c java App        <- shell chặn đường
   PID 7  java App
   -> 10446 ms,  Exit=137

EXEC form    CMD ["java", "App"]
   PID 1  java App
   -> 1415 ms,   Exit=143
```

Log mới là thứ cho thấy cái giá thật:

```
docker logs js  (shell form)          docker logs je  (exec form)
[06:53:42] dang phuc vu request...    [06:53:44] dang phuc vu request...
[06:53:44] dang phuc vu request...    [06:53:46] >>> SHUTDOWN HOOK CHAY <<<
                                      [06:53:46]     dang dong connection pool...
   <- log DỪNG NGANG.                 [06:53:46]     dang cho request cuoi cung xong...
      Không một dòng dọn dẹp.         [06:53:47] >>> DON DEP XONG, thoat tu te <<<
```

Bên trái chính là thứ xảy ra với Spring Boot khi dùng shell form: mất `@PreDestroy`,
không đóng connection pool, không commit offset Kafka.

---

## Q1 ✅

```
t1:  PID 1  sh -c sleep 600      PID 7  sleep 600
t2:  PID 1  sleep 600
```

`exec` thay thế shell → chương trình kế thừa PID 1, shell biến mất khỏi bảng process.

---

## Q2 ⚠️ — số bị ngược, lý do sai

Học viên ghi *"t1 mất 0s, t2 mất hơn 10.34s"*. Đo thật: **cả hai đều ~10.4s**.
Con số `0s` gần như chắc chắn do container đó đã dừng từ trước khi bấm `Measure-Command`.

Lý do học viên đưa ra:

> *"do PID 1 nhận được lệnh sleep 600 nên nó sẽ chờ đúng 600s để tắt"*

Sai. Nếu chờ đủ 600 giây thì `docker stop` mất 10 **phút**, không phải 10 **giây**.

Chuỗi sự kiện thật:

```
0.0s   docker stop gửi SIGTERM cho PID 1
0.0s   sleep không có handler + là PID 1 -> kernel VỨT BỎ signal
       ... Docker đếm ngược grace period ...
10.4s  hết giờ -> SIGKILL -> Exit 137
```

**Hai con số phải tách bạch:**

| Con số | Là gì | Đổi bằng cách nào |
|---|---|---|
| `600` | Tham số của `sleep` | Đổi lệnh |
| `10s` | **Grace period của Docker** | `docker stop -t <giây>`, `STOPSIGNAL`, `stop_grace_period` |

---

## Q3 ⚠️ — nghi ngờ của học viên là ĐÚNG

> *"Tôi chưa hiểu sao t2 lại nhanh, tôi thấy t1 tắt luôn mà"*

Không có gì để hiểu — t2 **không** nhanh. Đề sai (xem phần đính chính).

Phần định nghĩa `exec` thì đúng:

> **`exec` bảo shell tự thay thế chính nó bằng chương trình mới — cùng một PID,
> shell biến mất khỏi bảng process.**

---

## Q4 ✅

`CMD ["/bin/bash"]` của image bị `echo "xin chao"` thay thế hoàn toàn.
Bản chất của `CMD`: **giá trị mặc định, ai cũng ghi đè được**.

---

## Q5 ✅ kết quả đúng — nhưng phép thử che mất điểm mấu chốt

```
docker run lab:ep "xin chao"   ->  xin chao      # đúng
```

Đổi tham số là lộ ngay khác biệt:

```
ENTRYPOINT ["echo"]                CMD ["echo"]
  docker run lab:ep ls               docker run lab:cmd "xin chao"
  ->  ls                             ->  Error: executable file not found: "xin chao"
      (IN RA chữ "ls",
       không chạy lệnh ls)
```

| | `docker run img ls` |
|---|---|
| `ENTRYPOINT ["echo"]` | `echo` **vẫn chạy**, `ls` thành **tham số** → in ra chữ `ls` |
| `CMD ["echo"]` | `echo` **bị vứt bỏ**, Docker cố **chạy** `ls` |

Cùng ra `xin chao` ở ví dụ đầu nhưng **vì hai lý do khác hẳn nhau**.
Với `ENTRYPOINT`, image là **một chương trình cố định** — chỉ đổi được tham số.

---

## Q6 ⚠️ — đúng chỗ sai, sai lý do. Câu đáng học nhất

Học viên viết:

> *"chạy ở 1 process khác, không phải process của container nên sẽ không lấy được biến của ENV"*

Kiểm chứng:

```
EXEC form   CMD ["echo", "duong dan la: $APP_HOME/app.jar"]
  ->  duong dan la: $APP_HOME/app.jar        # KHÔNG thay thế

SHELL form  CMD echo "duong dan la: $APP_HOME/app.jar"
  ->  duong dan la: /opt/app/app.jar         # có thay thế
```

Chỗ phá vỡ lập luận:

```
docker run --rm lab:v1 env | grep APP_HOME
  ->  APP_HOME=/opt/app          # BIẾN VẪN CÓ TRONG CONTAINER
```

Biến môi trường **hoàn toàn tồn tại**. Process nhận được nó trong environment.

> **`$APP_HOME` chỉ là cú pháp của SHELL.** Kernel không biết dấu `$` nghĩa là gì.
> Exec form chạy thẳng binary, **không có shell nào ở đó** để thay thế.
> Chuỗi được truyền **nguyên xi** làm tham số.

**Thiếu người phiên dịch, không phải thiếu dữ liệu.**

Sửa:

```dockerfile
# Cách 1 — gọi shell có chủ đích, nhớ chữ exec
CMD ["sh", "-c", "exec java -jar $APP_HOME/app.jar"]

# Cách 2 — tốt hơn: đừng cần biến ở đó nữa
WORKDIR /opt/app
CMD ["java", "-jar", "app.jar"]
```

---

## Q7 — zombie process (học viên chưa trả lời)

App Java gọi `ProcessBuilder` mỗi ~0.2s (giống mỗi lần user upload video):

```
                  KHÔNG --init          CÓ --init
  sau  5s    ->     23 zombie             0 zombie
  sau 15s    ->     75 zombie             0 zombie
  sau 30s    ->    127 zombie             0 zombie
  sau ~35s   ->    176 zombie             0 zombie
```

**Chẩn đoán: cạn PID vì zombie không được thu dọn.**

### Cơ chế

```
1. JVM (PID 1) gọi ProcessBuilder chạy ffmpeg
2. Process trung gian thoát trước khi ffmpeg xong
3. ffmpeg thành MỒ CÔI -> kernel giao cho PID 1 nhận nuôi
4. ffmpeg chạy xong, chết -> thành ZOMBIE, chờ PID 1 gọi wait()
5. JVM chỉ reap CON RUỘT. Con NUÔI thì nó không biết
   -> zombie nằm lại vĩnh viễn, mỗi con giữ một PID
```

`pid_max` = **99 999**. Tốc độ ~5 zombie/giây → cạn sau khoảng **5–6 giờ**.
Đúng kiểu "staging thì ngon, production hai ngày thì treo".

### Vì sao log không báo lỗi

Zombie **không phải lỗi của app**. Không crash, không exception.
App chỉ **không tạo được process/thread mới** nữa:

- không mở được connection mới
- thread pool không sinh thêm thread
- healthcheck vẫn xanh nếu chỉ ping endpoint tĩnh
- `docker ps` vẫn báo **Up**

Container "sống" mà không phục vụ được ai.

### Hai thứ cần sửa

| | Sửa gì | Chữa cái gì |
|---|---|---|
| **1** | `CMD ["java", "-jar", "app.jar"]` — exec form | Signal tới thẳng JVM → graceful shutdown |
| **2** | `--init` (compose: `init: true`) | Cắm `tini` làm PID 1 → reap zombie |

**`--init` không sửa được shell form, và exec form không dọn được zombie.** Phải làm cả hai.

```
PID 1  /sbin/docker-init -- java -jar app.jar     <- tini
PID 7  java -jar app.jar                          <- app được tini bảo kê
```

### 🔍 Không phải PID 1 nào cũng để lại zombie

Demo zombie bằng **shell** không tái hiện được — 0 zombie. Lý do: `sh` trong vòng lặp
liên tục gọi `waitpid(-1)` để chờ lệnh foreground, và lệnh gọi đó **vô tình reap luôn
mọi con nuôi**. Shell thu dọn zombie một cách tình cờ.

JVM thì không — nó có `process reaper thread` riêng nhưng thread đó **chỉ theo dõi con ruột**.
Con nuôi do kernel giao thì bỏ mặc. Node.js cũng vậy.

> **"PID 1 không reap zombie" không đúng với mọi PID 1.** Nó đúng với **app runtime**
> (JVM, Node, Python) — tức là đúng với chính thứ bạn chạy trong production.

---

## Nhận xét chung

**Nắm chắc:** `exec` làm gì · `CMD` bị ghi đè thế nào · định vị được lỗi `$APP_HOME`.

**Cần chỉnh:** Q2 và Q6 lệch cùng một kiểu — **đoán cơ chế** thay vì truy đến tận nơi.
Q2 đoán "chờ 600s" (thực ra là grace period 10s của Docker).
Q6 đoán "không lấy được biến ENV" (thực ra biến có, chỉ là không ai phiên dịch).

Cả hai đều kiểm chứng được bằng một lệnh: `docker run ... env` là ra ngay.

> Từ bài sau: khi định viết *"tôi nghĩ là do…"*, tìm **một lệnh chứng minh** trước khi viết.

---

## Lab còn lại trên máy

| Image | Nội dung |
|---|---|
| `lab:shell` | App Java, `CMD java App` — shell form |
| `lab:exec` | App Java, `CMD ["java","App"]` — exec form |
| `lab:zombie` | App Java sinh process mồ côi liên tục |

```powershell
docker run -d --name js lab:shell; docker run -d --name je lab:exec
Start-Sleep 3; docker stop js; docker stop je; docker logs js; docker logs je

docker run -d --name z1 lab:zombie          # không init
docker run -d --init --name z2 lab:zombie   # có init
Start-Sleep 15
docker exec z1 sh -c 'ps -eo stat | grep -c Z'
docker exec z2 sh -c 'ps -eo stat | grep -c Z'
```
