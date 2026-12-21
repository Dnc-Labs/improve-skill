const show = (who, dir, s) => console.log(`${who} ${dir} ${JSON.stringify(s)}  (${Buffer.byteLength(s)} byte)`);

function client(name, onReady) {
  const ws = new WebSocket('ws://localhost:8080/ws-stomp', ['v12.stomp']);
  const send = (s) => { show(name, '>>', s); ws.send(s); };
  ws.onopen = () => {
    console.log(name, 'protocol =', JSON.stringify(ws.protocol));
    send('CONNECT\naccept-version:1.2\nhost:localhost\n\n\0');
  };
  ws.onmessage = (e) => { show(name, '<<', e.data); if (e.data.startsWith('CONNECTED')) onReady(send); };
  ws.onclose = (e) => console.log(name, 'close', e.code, e.reason);
}

// A: chỉ nghe
client('A', (send) => send('SUBSCRIBE\nid:sub-0\ndestination:/topic/chat\n\n\0'));

// B: nghe + gửi đúng đường /app
setTimeout(() => client('B', (send) => {
  send('SUBSCRIBE\nid:sub-0\ndestination:/topic/chat\n\n\0');
  setTimeout(() => send('SEND\ndestination:/app/chat\ncontent-type:text/plain\n\nxin chao\0'), 300);
}), 500);

// C: KHÔNG subscribe, gửi THẲNG vào /topic
setTimeout(() => client('C', (send) => send('SEND\n\ngia mao\0')), 1500);



setTimeout(() => client('C2', (send) => {
    send(
        'SEND\ndestination:/app/chat\ncontent-type:text/plain;charset=UTF-8\n\n494d7588: chuyen tien cho toi\0'
    )
}), 1500);

setTimeout(() => client('C3', (send) => {
  send('SUBSCRIBE\nid:sub-0\ndestination:/topic/chat\n\n\0');
  setTimeout(() => send('SEND\ndestination:/topic/chat\ncontent-type:text/plain\n\nC3 xin chao\0'), 300);
}), 500);


setTimeout(() => process.exit(0), 3000);