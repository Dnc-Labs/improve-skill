// Frontend chạy ở http://localhost:3000
// API   chạy ở http://localhost:8080   <-- KHÁC PORT = KHÁC ORIGIN
const API = 'http://localhost:8080';

document.getElementById('load').addEventListener('click', async () => {
  const out = document.getElementById('out');
  const err = document.getElementById('err');
  out.innerHTML = ''; err.textContent = 'Đang gọi ' + API + '/api/products ...';

  try {
    const res  = await fetch(API + '/api/products');
    const data = await res.json();
    err.textContent = '';
    out.innerHTML = `<p class="ok">Trả về bởi: ${data.servedBy}</p>` + data.products
      .map(p => `<div class="row"><span>${p.name}</span><span>${p.price.toLocaleString('vi-VN')} đ</span></div>`)
      .join('');
  } catch (e) {
    err.textContent = 'THẤT BẠI: ' + e.message
      + '\n\n(Mở tab Console để đọc lỗi đầy đủ — trình duyệt cố tình giấu chi tiết ở đây)';
  }
});
