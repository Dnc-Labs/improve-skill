// ==== cart.js ====
export const items = [
  { name: 'Bàn phím cơ',      price: 1890000, qty: 1 },
  { name: 'Chuột không dây',  price: 450000,  qty: 2 },
  { name: 'Tai nghe',         price: 1200000, qty: 1 },
];

// Cùng tên `total` với utils.js — nhưng lần này KHÔNG hề đụng nhau.
let total = 0;

export function calcTotal() {
  total = 0;
  for (const it of items) total += it.price * it.qty;
  return total;
}
