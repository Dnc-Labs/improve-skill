// Đường dẫn TƯƠNG ĐỐI: trình duyệt gọi về chính origin đang mở (localhost:8000),
// nginx nhận rồi định tuyến tiếp sang backend. Không cần host, không cần port.
const API = '';

const out = document.getElementById('out');
const err = document.getElementById('err');

// Khi API chết, tải trang bảo trì về và hiển thị đè lên toàn bộ trang.
async function hienTrangBaoTri(status, message) {
  try {
    const html = await fetch('/maintenance.html').then(r => r.text());
    document.body.innerHTML = html;
  } catch {
    // Đến trang bảo trì cũng không tải được thì đành hiển thị chữ trần
    document.body.innerHTML = `<h1>Hệ thống đang bảo trì</h1><p>${message} (HTTP ${status})</p>`;
  }
}

document.getElementById('load').addEventListener('click', async () => {
  out.innerHTML = '';
  err.textContent = 'Đang gọi ' + API + '/api/products ...';

  try {
    const res = await fetch(API + '/api/products');

    // LUÔN log, không nhét vào trong if - để lúc thành công cũng nhìn thấy
    console.log('res:', res.status, 'ok =', res.ok, '| content-type =', res.headers.get('content-type'));

    // fetch() KHÔNG tự ném lỗi khi gặp 4xx/5xx. Phải tự kiểm tra res.ok.
    if (!res.ok) {
      const info = await res.json().catch(() => ({ message: 'Không rõ nguyên nhân' }));
      console.warn('Backend lỗi:', res.status, info);
      return hienTrangBaoTri(res.status, info.message);
    }

    const data = await res.json();
    err.textContent = '';
    out.innerHTML = `<p class="ok">Trả về bởi: ${data.servedBy}</p>` + data.products
      .map(p => `<div class="row"><span>${p.name}</span><span>${p.price.toLocaleString('vi-VN')} đ</span></div>`)
      .join('');

  } catch (e) {
    // Chỉ vào đây khi lỗi TẦNG MẠNG (mất mạng, nginx chết) - không phải lỗi HTTP
    console.error('Lỗi mạng:', e);
    err.textContent = 'Không kết nối được tới máy chủ: ' + e.message;
  }
});
