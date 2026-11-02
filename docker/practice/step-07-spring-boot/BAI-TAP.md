# Bài tập 2.1 — Đóng gói Spring Boot & multi-stage build

Chạy trong **PowerShell**, từ thư mục `app/`. Ghi trả lời vào `Tra_loi.txt`.

> Mọi lệnh đã được mentor **chạy thật** trên máy này, và mọi câu suy luận đã được
> **tự giải lại** trước khi ra đề. Kết quả bạn khác → báo lại.

---

## Chuẩn bị

```powershell
cd app
docker build -f Dockerfile.naive      -t sb:naive   .
docker build -f Dockerfile.multistage -t sb:multi   .
docker build -f Dockerfile.alpine     -t sb:alpine  .
docker build -f Dockerfile.nonroot    -t sb:nonroot .
docker rm -f sb1 sb2 sb3 sb4 sbg 2>$null
```

*(Lần build đầu mất vài phút vì phải tải Maven dependency.)*

---

## Bài 1 — Đo cái giá của sự ngây thơ

```powershell
docker images sb
docker run --rm sb:multi ls -lh /app/app.jar
docker run --rm sb:naive sh -c 'du -sh /root/.m2 /app/target /app/src /usr/share/maven'
```

**Q1.** Điền bảng:

| Image | Kích thước |
|---|---|
| `sb:naive` | |
| `sb:multi` | |
| `sb:alpine` | |
| file `app.jar` | |

**Q2.** `sb:naive` nặng hơn `sb:multi` bao nhiêu MB? Liệt kê **bốn** thứ nằm trong
`sb:naive` mà **không cần** lúc chạy, kèm dung lượng.

**Q3.** `sb:alpine` là 330MB, nhưng `app.jar` chỉ 23MB. Vậy 307MB còn lại là gì?
Có cắt tiếp được không?

---

## Bài 2 — Đọc hai Dockerfile

Mở [app/Dockerfile.naive](app/Dockerfile.naive) và [app/Dockerfile.multistage](app/Dockerfile.multistage).

**Q4.** Trong `Dockerfile.multistage` có **hai** chữ `FROM`. Giải thích chuyện gì xảy ra
với stage thứ nhất sau khi build xong.

**Q5.** Dòng `COPY --from=build /app/target/app-1.0.0.jar app.jar` — `--from=build`
lấy `build` ở đâu ra? Nếu xoá `--from=build` thì sao?

**Q6.** Vì sao stage build phải tách `COPY pom.xml` + `mvn dependency:go-offline`
ra **trước** `COPY src`? *(nối vào bài 1.3 Q12)*

**Q7.** Sửa một dòng Java rồi build lại cả hai. Đo thời gian:
```powershell
'// comment moi' | Add-Content src\main\java\demo\App.java
Measure-Command { docker build -f Dockerfile.naive      -t sb:naive . } | Select TotalSeconds
Measure-Command { docker build -f Dockerfile.multistage -t sb:multi . } | Select TotalSeconds
```
Cái nào nhanh hơn? Bước nào được `CACHED`?

---

## Bài 3 — 🔴 JVM nhìn thấy gì trong container

*(nối thẳng vào bài 1.1 — `free` nói dối)*

```powershell
docker run -d --name sb1 -p 8080:8080 sb:alpine
Start-Sleep 12
curl http://localhost:8080
docker rm -f sb1

docker run -d --name sb2 -p 8080:8080 --memory=512m sb:alpine
Start-Sleep 12
curl http://localhost:8080
docker exec sb2 free -m
docker rm -f sb2

docker run -d --name sb3 -p 8080:8080 --memory=512m --cpus=2 sb:alpine
Start-Sleep 12
curl http://localhost:8080
docker rm -f sb3
```

**Q8.** Điền bảng:

| Chạy thế nào | `maxHeapMB` | `cpus` |
|---|---|---|
| không giới hạn | | |
| `--memory=512m` | | |
| `--memory=512m --cpus=2` | | |

**Q9.** Với `--memory=512m`, heap là bao nhiêu? Tính tỉ lệ heap / limit.
Con số đó khớp với mặc định nào của JVM?

**Q10.** `free -m` trong container báo bao nhiêu? Vì sao JVM **không** bị lừa bởi con số đó,
trong khi `free` thì bị? *(nhắc lại bài 1.1)*

**Q11.** *(quan trọng)* Bạn trả tiền cho 512MB RAM nhưng app chỉ dùng được ~24% làm heap.
Thử sửa:
```powershell
docker run -d --name sb4 -p 8080:8080 --memory=512m --cpus=2 `
  -e JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75" sb:alpine
Start-Sleep 12
curl http://localhost:8080
docker rm -f sb4
```
Heap mới là bao nhiêu? Gấp mấy lần?

**Q12.** Vì sao dùng `-XX:MaxRAMPercentage=75` **tốt hơn** `-Xmx384m` cứng?
Nêu **hai** lý do.

**Q13.** Vì sao **không** đặt `MaxRAMPercentage=100`? 25% còn lại dùng vào việc gì?

---

## Bài 4 — Non-root

```powershell
docker run --rm sb:alpine id
docker run --rm sb:nonroot id

docker run --rm --user root sb:alpine sh -c 'echo x >> /etc/passwd && echo "GHI DUOC"'
docker run --rm sb:nonroot sh -c 'echo x >> /etc/passwd && echo "GHI DUOC"'
```

**Q14.** `sb:alpine` chạy bằng user nào (uid bao nhiêu)? `sb:nonroot` thì sao?

**Q15.** Container đã có namespace cô lập rồi (bài 1.1). Vậy chạy bằng `root` **nguy hiểm**
chỗ nào? Nêu một kịch bản cụ thể.

**Q16.** Đọc [app/Dockerfile.nonroot](app/Dockerfile.nonroot). Giải thích **ba** dòng:
| Dòng | Để làm gì |
|---|---|
| `RUN addgroup -S app && adduser -S -G app app` | |
| `COPY --from=build --chown=app:app ...` | |
| `USER app` | |

**Q17.** Nếu quên `--chown=app:app` thì chuyện gì xảy ra? *(suy luận — app chỉ ĐỌC file jar)*

**Q18.** `docker run --user root sb:nonroot ...` vẫn chạy được bằng root.
Vậy `USER app` trong Dockerfile có tác dụng gì, và **không** có tác dụng gì?

---

## Bài 5 — Graceful shutdown của Spring Boot thật

```powershell
docker run -d --name sbg -p 8080:8080 sb:nonroot
Start-Sleep 12
Measure-Command { docker stop sbg } | Select TotalSeconds
docker inspect sbg --format "{{.State.ExitCode}}"
docker logs sbg
docker rm -f sbg
```

**Q19.** `docker stop` mất bao lâu? Exit code bao nhiêu?
Log có những dòng nào liên quan tới shutdown?

**Q20.** *(bẫy — nối bài 1.6 Q16)* Ở bài 1.6, app Node thoát với **Exit=0**.
Ở đây Spring Boot thoát với exit code **khác**. Vì sao khác? Ai quyết định con số đó?

**Q21.** File `application.properties` có `server.shutdown=graceful`.
Nếu **bỏ** dòng đó đi thì mất gì? *(gợi ý: đọc dòng log Tomcat)*

---

## Dọn dẹp

```powershell
docker rm -f sb1 sb2 sb3 sb4 sbg 2>$null
# giữ lại image để dùng cho bài sau
```

---

## Tự chấm

- [ ] Tôi giải thích được multi-stage build bằng một câu, và biết nó cắt được bao nhiêu MB.
- [ ] Tôi viết được stage build cho Maven sao cho sửa code không phải tải lại dependency.
- [ ] Tôi biết JVM trong container thấy bao nhiêu RAM và vì sao cần `MaxRAMPercentage`.
- [ ] Tôi biết vì sao chạy non-root, và biết `USER` **không** bảo vệ được gì.
- [ ] Tôi xác nhận được Spring Boot `@PreDestroy` thật sự chạy khi `docker stop`.
