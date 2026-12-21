import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';

function App() {
  const [jobs, setJobs] = useState([]);
  const [error, setError] = useState(null);
  const path = window.location.pathname; // để thử SPA fallback: mở /jobs/123 rồi F5

  const load = () =>
    fetch('/api/jobs')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setJobs)
      .catch((e) => setError(e.message));

  const create = () =>
    fetch('/api/jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: `job lúc ${new Date().toLocaleTimeString()}` }),
    }).then(load);

  useEffect(() => {
    load();
    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', maxWidth: 640, margin: '2rem auto' }}>
      <h1>Capstone Jobs</h1>
      <p>
        Đường dẫn hiện tại: <code>{path}</code>
      </p>
      <button onClick={create}>Tạo job</button>
      {error && <p style={{ color: 'red' }}>Lỗi gọi API: {error}</p>}
      <table>
        <thead>
          <tr><th>id</th><th>payload</th><th>status</th></tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id}><td>{j.id}</td><td>{j.payload}</td><td>{j.status}</td></tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
