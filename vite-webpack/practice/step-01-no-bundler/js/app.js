// ==== app.js ====
// Điểm khởi động. Phụ thuộc vào CẢ utils.js VÀ cart.js — nhưng không cách nào khai báo điều đó.

function render() {
  var cartEl = document.getElementById('cart');
  var html = '';
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    logCall();
    html += '<div class="row"><span>' + it.name + ' x' + it.qty + '</span>'
          + '<span>' + formatPrice(it.price * it.qty) + '</span></div>';
  }
  cartEl.innerHTML = html;

  document.getElementById('total').textContent = 'Tổng: ' + formatPrice(calcTotal());
}

window.onerror = function (msg) {
  document.getElementById('err').textContent = 'LỖI: ' + msg;
};

render();

document.getElementById('again').addEventListener('click', render);
