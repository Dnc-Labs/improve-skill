# 4. Load balancing — `upstream`

## Khái niệm

```nginx
upstream api_cluster {                       # đặt TÊN cho một NHÓM server
  server host.docker.internal:8080;
  server host.docker.internal:8081;
  server host.docker.internal:8082;
}

location /api/ {
  proxy_pass http://api_cluster;             # trỏ vào TÊN NHÓM, không phải 1 máy
}
```

**Frontend không sửa một ký tự nào.** Nó gọi `/api/products` — đường dẫn tương đối,
không biết và không cần biết phía sau có 1 hay 300 backend.

## Kết quả đo thật (round-robin mặc định)

```
lan 1 -> api-1     lan 4 -> api-1     lan 7 -> api-1
lan 2 -> api-2     lan 5 -> api-2     lan 8 -> api-2
lan 3 -> api-3     lan 6 -> api-3     lan 9 -> api-3
```

## 4 thuật toán chia tải

| Thuật toán | Cú pháp | Dùng khi |
|---|---|---|
| **Round-robin** | *(mặc định)* | Request nặng như nhau, backend giống nhau |
| **Least connections** | `least_conn;` | Request nặng nhẹ chênh lệch nhiều |
| **IP hash** | `ip_hash;` | Cần một user luôn về đúng một máy |
| **Weighted** | `server ... weight=3;` | Máy khoẻ yếu khác nhau |

## Tự động chuyển máy khi sự cố

```nginx
server host.docker.internal:8080  max_fails=2  fail_timeout=10s;

proxy_next_upstream error timeout http_502 http_503 http_504;
```

**Log thật khi giết api-2 giữa lúc đang chạy:**

```
"GET /api/products" -> 200  0.011s  upstream=192.168.65.254:8081, 192.168.65.254:8082
                                              ↑ thử máy này         ↑ rồi nhảy sang máy này
```

**Hai địa chỉ trong một dòng log.** Nginx gọi `8081` -> `Connection refused` ->
**tự động thử lại** `8082` -> thành công -> trả `200`.

Client **không hề biết** có sự cố. Chỉ tốn thêm `0.011s` thay vì `0.003s`.
9/9 request vẫn thành công dù mất 1/3 số backend.

## Passive health check — nginx KHÔNG chủ động ping

> **Nginx bản open-source KHÔNG BAO GIỜ chủ động kiểm tra backend.**

```
1. api-2 hỏng 2 lần        -> đánh dấu "down", loại khỏi vòng quay
2. Đếm ngược 10s (fail_timeout)
3. Hết 10s                 -> đưa api-2 TRỞ LẠI vòng quay
4. Request THẬT tiếp theo rơi vào api-2  -> đây chính là phép thử
      OK   -> coi như đã khoẻ
      hỏng -> đánh dấu down lại, đếm ngược 10s nữa
```

> **Người dùng đầu tiên sau mỗi chu kỳ 10 giây chính là "chuột bạch".**

**Active health check** (nginx tự gọi `/api/health` mỗi 5s) là tính năng **có phí** (NGINX Plus).
Bản miễn phí không có. Thực tế người ta né bằng:
- **Kubernetes** `readinessProbe` — k8s tự gỡ pod chưa sẵn sàng khỏi service
- **Cloud LB** (AWS ALB, GCP LB) — có active health check sẵn
- **HAProxy** — bản miễn phí đã có

### Bẫy: `fail_timeout` mang HAI nghĩa cùng lúc
1. *Khoảng thời gian đếm lỗi* — "2 lần hỏng **trong vòng** 10s"
2. *Thời gian bị phạt* — "bị loại khỏi vòng quay **trong** 10s"

Cùng một tham số, hai vai trò. Chỗ này rất dễ rối khi đọc docs nginx.

## CÁI BẪY LỚN NHẤT: session trong bộ nhớ

Khi bật load balancing cho app Spring Boot lưu `HttpSession` trong RAM:

```
Request 1 (đăng nhập)     -> api-1  ->  api-1 lưu session vào RAM của nó
Request 2 (xem giỏ hàng)  -> api-2  ->  api-2 KHÔNG có session -> "vui lòng đăng nhập lại"
Request 3 (thanh toán)    -> api-3  ->  lại đăng xuất
```

> **Triệu chứng: user bị đăng xuất ngẫu nhiên khoảng 2/3 số lần thao tác.**
> Bug này cực khó chịu vì **không tái hiện ổn định**.

**Ba cách chữa, theo thứ tự ưu tiên:**

1. **Stateless + JWT** — không lưu gì trên server. Tốt nhất.
2. **Session tập trung** — đẩy ra Redis (Spring Session làm sẵn). Tốt.
3. **Sticky session** (`ip_hash`) — **giải pháp cuối cùng**. Nó phá vỡ chính mục đích của
   load balancing: máy đó chết là user mất session, và tải chia không đều.

> **Muốn scale ngang (horizontal scaling), ứng dụng phải stateless.**
> Load balancer không TẠO RA khả năng scale — nó chỉ **LỘ RA** việc app của bạn có stateless hay không.

## Nginx có phải Single Point of Failure không?

**Có.** Và câu trả lời của ngành công nghiệp:

> ### Không ai xoá bỏ được SPOF. Người ta chỉ ĐẨY NÓ XUỐNG một tầng đáng tin cậy hơn.

| Nấc | Cách làm | Điểm yếu |
|---|---|---|
| 1 | Chạy 2 con nginx | Ai quyết định user vào con nào? -> chỉ đẩy vấn đề lên trên |
| 2 | DNS round-robin | DNS **bị cache** khắp nơi -> không chuyển đổi nhanh được |
| 3 | **Virtual IP + `keepalived` (VRRP)** | 2 máy chia sẻ 1 IP ảo, standby chiếm IP trong **1–3 giây**. Chuẩn kinh điển của hệ thống tự vận hành |
| 4 | **Cloud LB** (AWS ALB, GCP LB) | SPOF vẫn còn — nhưng là vấn đề của Amazon, không phải của bạn |
| 5 | **Anycast** (Cloudflare, Fastly) | Cùng 1 IP quảng bá từ hàng trăm datacenter |

> Ở tầng cuối cùng, SPOF luôn còn — và nó là **DNS**. Nhưng DNS là hệ thống phân tán,
> dư thừa nhiều lớp, chạy ổn định 40 năm. Ta chấp nhận nó.

**Bài học tổng quát:**

> **"Loại bỏ SPOF" là mục tiêu không đạt được. Việc thật của kỹ sư là: đẩy SPOF xuống
> tầng có độ tin cậy cao hơn nhiều so với thứ nó đang bảo vệ, rồi dừng lại ở đó.**

Câu hỏi đúng không phải *"còn SPOF không?"* mà là *"SPOF nằm ở đâu, xác suất hỏng bao nhiêu,
hỏng thì mất bao lâu để phục hồi?"*

Thực tế: nginx **cực kỳ ổn định**, hiếm khi tự crash. Rủi ro thật là: máy chủ hỏng,
mất mạng, và **sai config khi reload** — cái thứ ba gây sập nhiều nhất.
