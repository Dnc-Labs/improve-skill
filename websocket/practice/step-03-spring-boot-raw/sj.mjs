// import { Client } from '@stomp/stompjs';

// const t0 = Date.now();
// const ts = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

// const c = new Client({
//   brokerURL: 'ws://localhost:8080/ws-stomp',
//   heartbeatIncoming: 5000,     // cy: muốn nhận heartbeat mỗi 5s
//   heartbeatOutgoing: 5000,     // cx: sẽ gửi heartbeat mỗi 5s (thư viện tự gửi)
//   reconnectDelay: 2000,        // mất kết nối → tự reconnect sau 2s
//   debug: (s) => console.log(ts(), '[dbg]', JSON.stringify(s)),

//   onConnect: (frame) => {
//     console.log(ts(), 'onConnect', JSON.stringify(frame.headers));
//     c.subscribe('/topic/chat', (m) =>
//       console.log(ts(), 'MSG', m.headers['content-type'], m.body));
//     c.publish({ destination: '/app/chat', body: 'xin chao tu stompjs' });
//     c.publish({ destination: '/topic/chat', body: 'gia mao' });   // ← thí nghiệm 2
//   },
//   onStompError: (f) => console.log(ts(), 'STOMP ERROR', f.headers.message),
//   onWebSocketClose: (e) => console.log(ts(), 'WS close', e.code),
// });

// c.activate();
// setTimeout(() => process.exit(0), 9000);

import { Client } from '@stomp/stompjs';

const BASE = 1000, MAX_DELAY = 30000, MAX_FAILS = 5, STABLE_MS = 10000;
let fails = 0, stableTimer;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const ts = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';


const c = new Client({
  brokerURL: 'ws://localhost:8080/ws-stomp',
  reconnectDelay: 100,                       // thư viện gọi lại nhanh; độ trễ thật nằm trong beforeConnect
  beforeConnect: async () => {
    if (fails === 0) return;
    const exp = Math.min(MAX_DELAY, BASE * 2 ** (fails - 1));
    await sleep(Math.round(exp / 2 + Math.random() * exp / 2));   // backoff + jitter
  },
  onConnect: (frame) => {
    stableTimer = setTimeout(() => { fails = 0; }, STABLE_MS);    // chỉ reset khi sống ổn định ≥ 10s
    console.log(ts(), 'onConnect', JSON.stringify(frame.headers));
    c.subscribe('/topic/chat', (m) =>
      console.log(ts(), 'MSG', m.headers['content-type'], m.body));
    c.publish({ destination: '/app/chat', body: 'xin chao tu stompjs' });
    c.publish({ destination: '/topic/chat', body: 'gia mao' });
  },
  onWebSocketClose: () => {
    clearTimeout(stableTimer);
    if (++fails >= MAX_FAILS) c.deactivate();                    // bỏ cuộc → báo UI / chuyển polling
  },
});
c.activate();

setTimeout(() => process.exit(0), 40000);