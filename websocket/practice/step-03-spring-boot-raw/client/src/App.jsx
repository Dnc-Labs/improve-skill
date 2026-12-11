import { useEffect, useRef, useState } from 'react'

const WS_URL = 'ws://localhost:8080/ws'

export default function App() {
  const wsRef = useRef(null)
  const [status, setStatus] = useState('CONNECTING')
  const [logs, setLogs] = useState([])
  const [text, setText] = useState('')

  const addLog = (line) =>
    setLogs((prev) => [...prev, `${new Date().toLocaleTimeString()}  ${line}`])

  useEffect(() => {
    const ws = new WebSocket(WS_URL)                      // (1)
    wsRef.current = ws

    ws.onopen = () => { setStatus('OPEN'); addLog('onopen') }
    ws.onmessage = (e) => addLog(`onmessage: ${e.data}`)  // (2)
    ws.onerror = () => addLog('onerror')                  // (3)
    ws.onclose = (e) => {
      setStatus('CLOSED')
      addLog(`onclose: code=${e.code} reason="${e.reason}" wasClean=${e.wasClean}`)
    }

    return () => ws.close(1000, 'unmount')                // (4)
  }, [])

  const send = () => {
    wsRef.current.send(text)
    addLog(`send: ${text}`)
    setText('')
  }

  const close = () => {
    wsRef.current.close(1000, 'bye');
  }

  return (
    <div style={{ fontFamily: 'monospace', padding: 16 }}>
      <h3>status: {status}</h3>
      <input value={text} onChange={(e) => setText(e.target.value)} />
      <button onClick={send} disabled={status !== 'OPEN'}>send</button>   {/* (5) */}
      <button onClick={close} >close</button>   {/* (5) */}
     
      <pre>{logs.join('\n')}</pre>
    </div>
  )
}