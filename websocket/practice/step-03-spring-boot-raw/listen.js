const ws = new WebSocket('ws://localhost:8080/ws');
ws.onopen = () => console.log('open');
ws.onmessage = (e) => console.log('msg', e.data);
ws.onclose = (e) => console.log('close', e.code, JSON.stringify(e.reason), e.wasClean);