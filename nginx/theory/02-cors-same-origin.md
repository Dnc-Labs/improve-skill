# 2. CORS & Same-Origin Policy — hiểu nhầm phổ biến nhất

## Sự thật cốt lõi

> **Server KHÔNG BAO GIỜ chặn CORS. Server chỉ CẤP PHÉP.
> Người chặn luôn luôn là TRÌNH DUYỆT.**

## Bằng chứng thực nghiệm (đã chạy trong buổi học)

| Cách gọi | Kết quả |
|---|---|
| Trình duyệt, FE ở `:3000` gọi API `:8080` | ❌ Lỗi CORS |
| `curl http://localhost:8080/api/products` | ✅ Có data |

**Cùng một server, cùng một URL.** Khác biệt duy nhất: `curl` không phải trình duyệt,
nên nó **không thực thi Same-Origin Policy**.

## Cơ chế thật, từng bước

```
1. JS ở localhost:3000 gọi localhost:8080  -> trình duyệt thấy KHÁC ORIGIN
2. Trình duyệt VẪN GỬI request, kèm header  Origin: http://localhost:3000
3. Server trả về 200 OK + data (server hoàn toàn không biết có vấn đề gì)
4. Trình duyệt kiểm tra: "có header Access-Control-Allow-Origin cho phép tôi không?"
5. KHÔNG có -> trình duyệt VỨT response vào thùng rác, ném lỗi cho JS
```

Bằng chứng: trong tab Network, request đó có **status 200**, tab Response **vẫn có data**.
Và log backend **vẫn ghi nhận** request đó.

## Origin là gì

Bộ ba: `scheme` + `host` + `port`. Chỉ cần MỘT cái khác là khác origin.

| URL A | URL B | Cùng origin? |
|---|---|---|
| `http://localhost:3000` | `http://localhost:8080` | ❌ khác port |
| `http://localhost:3000` | `https://localhost:3000` | ❌ khác scheme |
| `http://api.abc.com` | `http://abc.com` | ❌ khác host |
| `http://abc.com/trang-1` | `http://abc.com/trang-2` | ✅ path không tính |

## Hệ quả thực tế

> *"Em test bằng Postman thì ngon, mà gọi từ web thì lỗi CORS."*

Postman, curl, và mọi lời gọi backend-to-backend đều **không có Same-Origin Policy**.
Chúng không phải trình duyệt.

Same-Origin Policy sinh ra để bảo vệ **người dùng cuối** — ngăn trang web độc `hacker.com`
dùng cookie của bạn gọi `bank.com`. Nó KHÔNG phải cơ chế bảo vệ server.

## Giới hạn của `Access-Control-Allow-Origin: *`

> **`*` KHÔNG dùng được cùng `credentials` (cookie, `Authorization`).**
> Trình duyệt cấm tuyệt đối. Có login bằng cookie -> buộc phải liệt kê origin cụ thể.

Ngoài ra CORS quản theo **origin (domain của frontend)**, không phải IP của service.

## Nginx giải quyết bằng cách nào

> **Nginx không "sửa" lỗi CORS. Nó làm cho CORS KHÔNG BAO GIỜ XẢY RA.**

```
TRƯỚC:  trình duyệt ──► :3000 (web)      ✗ khác origin ✗
                    └──► :8080 (api)

SAU:    trình duyệt ──► :8000 ──► nginx ──┬──► file tĩnh
                                          └──► :8080 (api)
```

Với trình duyệt, mọi thứ đều là `localhost:8000` — **một origin duy nhất**.
Same-Origin Policy không kích hoạt.

## So sánh phạm vi hai giải pháp

| Vấn đề | Thêm header CORS | Đặt nginx phía trước |
|---|---|---|
| Lỗi CORS | ✅ chữa được | ✅ **không tồn tại** |
| User phải nhớ nhiều port | ❌ vẫn còn | ✅ chỉ 1 địa chỉ |
| Biến env cho từng môi trường | ❌ vẫn còn | ✅ dùng path `/api` tương đối |
| Backend chết là chết cả | ❌ vẫn còn | ✅ frontend vẫn sống |
| Cấu trúc hệ thống lộ ra | ❌ lộ | ✅ giấu kín |
| HTTPS/TLS | ❌ mỗi service tự lo | ✅ một chỗ lo hết |
| Chạy nhiều instance | ❌ không có | ✅ load balancing |

> Thêm header CORS chữa **một triệu chứng**. Nginx thay đổi **hình dạng kiến trúc**
> — và kéo theo hàng loạt vấn đề khác tự biến mất.
>
> **Đừng vá triệu chứng khi có thể đổi cấu trúc để bệnh không phát sinh.**
