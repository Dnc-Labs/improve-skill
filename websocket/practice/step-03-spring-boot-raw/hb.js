const t0 = Date.now();
const ts = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

function mk(name, hb, beatEvery) {
  const ws = new WebSocket('ws://localhost:8080/ws-stomp', ['v12.stomp']);
  let iv;
  ws.onopen = () => ws.send(`CONNECT\naccept-version:1.2\nhost:localhost\nheart-beat:${hb}\n\n\0`);
  ws.onmessage = (e) => {
    console.log(ts(), name, '<<', JSON.stringify(e.data), Buffer.byteLength(e.data));
    if (e.data.startsWith('CONNECTED') && beatEvery) iv = setInterval(() => ws.send('\n'), beatEvery);
  };
  ws.onclose = (e) => { clearInterval(iv); console.log(ts(), name, 'close', e.code, JSON.stringify(e.reason)); };
}

mk('SILENT', '5000,5000', 0);     // hứa gửi mỗi 5s nhưng KHÔNG gửi gì
mk('GOOD',   '5000,5000', 5000);  // gửi "\n" mỗi 5s
mk('NOHB',   '0,0',       0);     // không xin heartbeat

setTimeout(() => process.exit(0), 40000);