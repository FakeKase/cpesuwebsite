import { useEffect, useState } from 'react';

// "Hello" page for Sprint 1: shows the server and database are reachable.
export default function App() {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth({ ok: false }));
  }, []);

  return (
    <main style={{ fontFamily: 'sans-serif', padding: 24 }}>
      <h1>CPE Student Union</h1>
      <p>Hello from the new site.</p>
      <p>Server: {health === null ? '…' : health.ok ? 'ok' : 'unreachable'}</p>
      <p>Database: {health?.db ?? '…'}</p>
    </main>
  );
}
