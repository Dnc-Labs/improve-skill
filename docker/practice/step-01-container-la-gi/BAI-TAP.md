# Bài tập 1.1 — Container là gì

> Chạy trong **PowerShell** (tránh lỗi đổi đường dẫn của Git Bash).
> Làm tuần tự. Ghi câu trả lời ngay dưới mỗi câu hỏi rồi gửi lại cho mentor.

---

## Chuẩn bị

```powershell
docker rm -f bt1 bt2 2>$null
docker pull ubuntu:24.04
```

---

## Bài 1 — Chứng minh container chỉ là một process

```powershell
docker run -d --name bt1 ubuntu:24.04 sleep 600
docker exec bt1 ps -ef
docker run --rm --pid=host ubuntu:24.04 ps -ef | Select-String "sleep 600"
```

**Q1.** PID của `sleep 600` nhìn từ trong container là bao nhiêu? Nhìn từ host là bao nhiêu?

**Q2.** Hai con số khác nhau. Vậy có **hai** process `sleep` đang chạy, hay **một**? Vì sao?

**Q3.** Lệnh thứ ba chạy trong *một container khác*, nhưng vẫn thấy được process của `bt1`.
Cờ nào làm được điều đó, và nó đã **tắt** cái gì đi?

---

## Bài 2 — Namespace: bịt mắt

```powershell
docker run --rm ubuntu:24.04 hostname
docker run --rm --uts=host ubuntu:24.04 hostname

docker run --rm ubuntu:24.04 ls /
docker run --rm ubuntu:24.04 cat /etc/os-release | Select-String "PRETTY"
```

**Q4.** Hai lệnh `hostname` cho kết quả khác nhau. Giải thích bằng từ "namespace".

**Q5.** Chạy lại `docker run --rm ubuntu:24.04 hostname` lần nữa — kết quả có giống
lần trước không? Vì sao? (gợi ý: hostname mặc định lấy từ đâu)

**Q6.** `/etc/os-release` báo Ubuntu 24.04. Nhưng máy bạn là Windows 11.
Vậy **Ubuntu nào** đang chạy? Có phải Docker đã cài Ubuntu vào máy bạn không?

---

## Bài 3 — Kernel dùng chung

```powershell
docker run --rm ubuntu:24.04 uname -r
docker run --rm alpine:3.20 uname -r
wsl -d docker-desktop uname -r
```

**Q7.** Ubuntu và Alpine là hai bản phân phối Linux **hoàn toàn khác nhau**.
Vì sao `uname -r` của chúng lại **giống hệt** nhau?

**Q8.** Suy ra: image `ubuntu:24.04` **chứa** những gì, và **không chứa** những gì?

---

## Bài 4 — cgroup: bóp cổ

```powershell
docker run --rm --memory=100m ubuntu:24.04 cat /sys/fs/cgroup/memory.max
docker run --rm --memory=100m ubuntu:24.04 free -m
docker run --rm --memory=100m --shm-size=300m ubuntu:24.04 dd if=/dev/zero of=/dev/shm/x bs=1M count=200
echo "exit code = $LASTEXITCODE"
```

**Q9.** `memory.max` báo bao nhiêu? `free -m` báo bao nhiêu? Vì sao **lệch nhau**?

**Q10.** Exit code của lệnh `dd` là bao nhiêu? Nó có nghĩa gì?

**Q11.** *(quan trọng)* Bạn deploy Spring Boot với `--memory=512m`, không đặt `-Xmx`.
JVM chạy Java 8u60. Chuyện gì xảy ra, và **vì sao** log ứng dụng **không** ghi lại lỗi nào?

---

## Bài 5 — Đọc "cái chết" của container thật trên máy bạn

Máy bạn có `keycloak-dev` đang ở trạng thái `Exited (143)`.

```powershell
docker ps -a --format "{{.Names}}`t{{.Status}}"
docker inspect keycloak-dev --format "Exit={{.State.ExitCode}} OOM={{.State.OOMKilled}} Err={{.State.Error}}"
```

Tự tạo thêm ba cái chết khác nhau để so sánh:

```powershell
# (A) chết vì hết RAM
docker run --rm --memory=100m --shm-size=300m ubuntu:24.04 dd if=/dev/zero of=/dev/shm/x bs=1M count=200
echo "A -> $LASTEXITCODE"

# (B) chết vì bị yêu cầu dừng tử tế
docker run -d --name bt2 ubuntu:24.04 sleep 600
docker stop bt2
docker inspect bt2 --format "B -> Exit={{.State.ExitCode}} OOM={{.State.OOMKilled}}"

# (C) chết vì lệnh trong container thất bại
docker run --rm ubuntu:24.04 ls /khong-ton-tai
echo "C -> $LASTEXITCODE"
```

**Q12.** Điền bảng:

| Case | Exit code | OOMKilled | Ai giết nó | Vì sao |
|------|-----------|-----------|------------|--------|
| A |  |  |  |  |
| B |  |  |  |  |
| C |  |  |  |  |
| keycloak-dev |  |  |  |  |

**Q13.** 137 và 143 đều có dạng `128 + n`. `n` là số gì? Tra ra `n` của từng cái và gọi tên tín hiệu.

**Q14.** Vì sao `143` là chuyện **bình thường**, còn `137` là chuyện **đáng lo**?

**Q15.** Container Spring Boot của bạn cứ `Exited (137)` liên tục. Kể ra 2 hướng xử lý,
và chỉ ra hướng nào **chỉ vá triệu chứng**.

## Dọn dẹp

```powershell
docker rm -f bt1 bt2 2>$null
```

---

## Tự chấm

- [ ] Tôi giải thích được vì sao container **không phải** máy ảo, không dùng từ "nhẹ hơn".
- [ ] Tôi phân biệt được **namespace** và **cgroup** bằng một câu mỗi thứ.
- [ ] Tôi biết `Exited (137)` nghĩa là gì mà không cần tra Google.
- [ ] Tôi giải thích được vì sao `free -m` trong container là **con số nói dối**.
