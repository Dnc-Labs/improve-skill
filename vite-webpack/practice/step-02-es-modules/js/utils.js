// ==== utils.js ====
// `export` = khai báo công khai: "đây là thứ tôi cho phép bên ngoài dùng".

export function formatPrice(n) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
}

// KHÔNG export => biến này là RIÊNG của module này. Không ai chạm tới được.
let total = 0;

export function logCall() {
  total = total + 1;
  console.log('[utils] formatPrice đã được gọi ' + total + ' lần');
}
