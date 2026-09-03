// ==== cart.js ====
// File này KHÔNG hề biết utils.js tồn tại. Nó chỉ "tin" rằng formatPrice có sẵn ở đâu đó.

var items = [
  { name: 'Bàn phím cơ', price: 1890000, qty: 1 },
  { name: 'Chuột không dây', price: 450000, qty: 2 },
  { name: 'Tai nghe',      price: 1200000, qty: 1 },
];

// Ở đây cũng khai báo `total`. Cùng tên với biến trong utils.js.
var total = 0;

function calcTotal() {
  total = 0;
  for (var i = 0; i < items.length; i++) {
    total += items[i].price * items[i].qty;
  }
  return total;
}
