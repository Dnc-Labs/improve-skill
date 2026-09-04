// SỬA DUY NHẤT 1 DÒNG: bỏ hẳn host + port, dùng đường dẫn TƯƠNG ĐỐI.
// Trình duyệt sẽ tự gọi về chính origin đang mở => nginx nhận và định tuyến tiếp.
const API = '';

document.getElementById('load').addEventListener('click', async () => {
  const out = document.getElementById('out');
  const err = document.getElementById('err');
  out.innerHTML = ''; err.textContent = 'Đang gọi ' + API + '/api/products ...';

  try {
    const res  = await fetch(API + '/api/products');
    console.log('res :', res)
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
