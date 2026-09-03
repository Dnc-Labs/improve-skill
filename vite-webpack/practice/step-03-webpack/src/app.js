import './styles.css';   // <-- CSS import trong file JS?! Trình duyệt sẽ nghẹn ở đây.
// ==== app.js ====
// Phụ thuộc giờ được VIẾT RA trong code, không còn nằm trong đầu người viết HTML.
import dayjs from 'dayjs';
import { formatPrice, logCall } from './utils.js';
import { items, calcTotal } from './cart.js';
import { chainDepth } from './chain/mod-00.js';

function render() {
  let html = '';
  for (const it of items) {
    logCall();
    html += `<div class="row"><span>${it.name} x${it.qty}</span>`
          + `<span>${formatPrice(it.price * it.qty)}</span></div>`;
  }
  document.getElementById('cart').innerHTML = html;
  document.getElementById('total').textContent = 'Tổng: ' + formatPrice(calcTotal());
  console.log('[app] độ sâu chuỗi import =', chainDepth);
  console.log('[app] render lúc', dayjs().format('HH:mm:ss'));
}

document.getElementById('again').addEventListener('click', render);
render();
