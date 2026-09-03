// ==== utils.js ====
// Không có module system. Mọi thứ khai báo ở đây đều nằm trên `window` (global scope).

function formatPrice(n) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
}

// Biến đếm nội bộ của utils, dùng để log
var total = 0;

function logCall() {
  total = total + 1;
  console.log('[utils] formatPrice đã được gọi ' + total + ' lần');
}
