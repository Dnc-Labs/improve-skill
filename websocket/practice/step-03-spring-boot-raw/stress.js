// N client cùng lúc, mỗi client gửi dồn M tin ngay khi kết nối
const N = +process.argv[2] || 10, M = +process.argv[3] || 200, PORT = 8080;
const res = []; let done = 0;
for (let i = 0; i < N; i++) {
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`);
  const r = { i, recv: 0, close: null }; res.push(r);
  ws.onopen = () => {
    for (let k = 0; k < M; k++) ws.send(`c${i}-m${k}`);
    setTimeout(() => ws.close(1000, 'done'), 4000);
  };
  ws.onmessage = () => r.recv++;
  ws.onclose = (e) => {
    r.close = `${e.code} ${e.reason}`;
    if (++done === N) {
      console.log('expected per client =', N * M + 1);
      res.forEach((x) => console.log(`client ${x.i}: recv=${x.recv} close=${x.close}`));
      process.exit(0);
    }
  };
}
setTimeout(() => { console.log('timeout'); res.forEach((x) => console.log(x)); process.exit(1); }, 15000);