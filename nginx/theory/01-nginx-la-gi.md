# 1. Nginx là gì

> **Nginx là một chương trình đứng CHẶN TRƯỚC ứng dụng của bạn. Mọi request từ Internet
> đều đi qua nó trước, rồi nó mới quyết định chuyển tiếp đi đâu.**

Thuật ngữ chính thức: **reverse proxy**.

## Sơ đồ

```
TRƯỚC:
Người dùng  ──────────────────────►  Spring Boot :8080

SAU:
                        ┌──────────────────────► Spring Boot :8080
Người dùng ──► nginx ───┼──────────────────────► Node service :3001
               :80/:443 └──────────────────────► file tĩnh (React build)
```

Nginx **không thay thế** Spring Boot. Nó **đứng trước** Spring Boot.

## Phép so sánh: lễ tân toà nhà

Không có lễ tân: khách phải tự biết "tầng 7, phòng 703", tự đi thang máy. Mỗi phòng tự lo an ninh.

Có lễ tân, khách chỉ nói "tôi cần gặp Kế toán":
- **Điều hướng** — biết Kế toán ở tầng nào (`routing`)
- **Kiểm soát** — ai được vào (`security`, `rate limiting`)
- **Chia tải** — Kế toán có 3 người, ai rảnh thì đưa tới (`load balancing`)
- **Giữ đồ chung** — brochure thì lễ tân phát luôn (`static files`, `cache`)
- **Che giấu cấu trúc** — khách không biết bên trong có mấy phòng

Toà nhà vẫn chạy được khi không có lễ tân. Nhưng khi lớn lên thì hỗn loạn.

## Vì sao dev hay nghe tên mà không hiểu

Nginx thường do DevOps/SRE dựng, dev chỉ nhận URL cuối cùng. Bạn thấy `https://api.congty.com`
chạy được, không biết đằng sau là nginx chuyển tiếp về `10.0.1.5:8080`.

Nhưng rất nhiều bug *"chạy ở máy em ngon mà lên server lỗi"* nằm đúng ở tầng này.

## Nginx KHÔNG chỉ là reverse proxy

| Vai trò | Việc nó làm |
|---|---|
| **Web server** | Trả file tĩnh (HTML/CSS/JS/ảnh) trực tiếp từ đĩa |
| **Reverse proxy** | Chuyển tiếp request sang backend |
| **Load balancer** | Chia tải giữa nhiều instance |
| **TLS terminator** | Gỡ mã hoá HTTPS, backend chỉ nói HTTP |
| **Cache** | Lưu tạm phản hồi, đỡ phiền backend |
| **API gateway (cơ bản)** | Rate limiting, chặn IP, viết lại URL |
