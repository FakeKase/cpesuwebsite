import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';

// Documents page (#12, DO-1): student forms in categories, searchable by title.
// The list and the files come from /documents in the repo, through /api/documents.

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const svg = (size, children) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const fileIcon = svg(20, (
  <>
    <path d="M11.67 2.5H5.83a1.67 1.67 0 0 0-1.66 1.67v11.66a1.67 1.67 0 0 0 1.66 1.67h8.34a1.67 1.67 0 0 0 1.66-1.67V6.67Z" />
    <path d="M11.67 2.5v4.17h4.16M7.5 10.83h5M7.5 14.17h5" />
  </>
));
const downloadIcon = svg(20, <path d="M10 3v10m-4-4 4 4 4-4M4 16.5h12" />);
const checkIcon = svg(20, <path d="m4.5 10.5 3.5 3.5 7.5-8" />);
const searchIcon = svg(18, (
  <>
    <circle cx="9" cy="9" r="5.5" />
    <path d="m13 13 4 4" />
  </>
));

export default function Documents() {
  const [data, setData] = useState(null); // { categories, documents } once loaded
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [done, setDone] = useState(() => new Set()); // files downloaded this visit
  const [toast, setToast] = useState(null); // { kind: 'ok' | 'error', text }
  const toastTimer = useRef();

  useEffect(() => {
    document.title = 'เอกสาร · CPE Student Union';
    fetch('/api/documents')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setData)
      .catch(() => setFailed(true));
    return () => {
      document.title = 'CPE Student Union';
      clearTimeout(toastTimer.current);
    };
  }, []);

  function show(kind, text) {
    clearTimeout(toastTimer.current);
    setToast({ kind, text });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  // Fetch first, so a missing file shows a toast instead of a blank error page.
  async function download(doc) {
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(doc.file)}`);
      if (!res.ok) throw new Error('missing');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDone((prev) => new Set(prev).add(doc.file));
      show('ok', `ดาวน์โหลด ${doc.title} แล้ว`);
    } catch {
      show('error', 'ไม่พบไฟล์นี้ กรุณาแจ้งองค์กรนักศึกษา');
    }
  }

  const words = query.trim().toLowerCase();
  const matches = (data?.documents ?? []).filter((d) => d.title.toLowerCase().includes(words));

  return (
    <div className="page">
      <header className="top">
        <Link to="/">
          <img className="logo" src={logo} alt="กลับหน้าแรก" width="84" height="38" />
        </Link>
      </header>

      <main className="docs">
        <h1>เอกสาร</h1>

        <label className="search">
          {searchIcon}
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาเอกสาร" aria-label="ค้นหาเอกสารตามชื่อ" />
        </label>

        {failed && <p className="docs-note">โหลดรายการเอกสารไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p>}
        {!data && !failed && <p className="docs-note">กำลังโหลด…</p>}
        {data && matches.length === 0 && <p className="docs-note">ไม่พบเอกสารที่ตรงกับ “{query.trim()}”</p>}

        {data?.categories.map((category) => {
          const rows = matches.filter((d) => d.category === category);
          if (rows.length === 0) return null;
          return (
            <section key={category} className="doc-group">
              <h2>{category}</h2>
              <ul>
                {rows.map((doc) => {
                  const isDone = done.has(doc.file);
                  return (
                    <li key={doc.file}>
                      <button type="button" className="doc" onClick={() => download(doc)}>
                        <span className="door-icon">{fileIcon}</span>
                        <span className="doc-text">
                          <strong>{doc.title}</strong>
                          <span>{doc.size === null ? 'PDF · ไม่พบไฟล์' : `PDF · ${formatSize(doc.size)}`}</span>
                        </span>
                        <span className={isDone ? 'doc-action done' : 'doc-action'}>
                          {isDone ? checkIcon : downloadIcon}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </main>

      <div className="toast-area" role="status" aria-live="polite">
        {toast && <p className={`toast ${toast.kind}`}>{toast.text}</p>}
      </div>
    </div>
  );
}
