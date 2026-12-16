import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';
import backIcon from '../assets/icons/back.svg';
import searchIcon from '../assets/icons/search.svg';
import downloadIcon from '../assets/icons/download.svg';
import checkIcon from '../assets/icons/check.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';
import externalIcon from '../assets/icons/external.svg';
import { SHOW_LOGIN } from '../config.js';

// Documents page (#12, DO-1). Figma: M7, M7b, M7c (phone), D7, D7b, D7c (desktop).
// The list and the files come from /documents in the repo, through /api/documents.

const ALL = 'ทั้งหมด';

// Each form gets one card per file type, PDF first.
const TYPES = [
  { kind: 'pdf', name: 'PDF', tile: 'PDF', fileKey: 'file', sizeKey: 'size' },
  { kind: 'docx', name: 'Word', tile: 'DOC', fileKey: 'docx', sizeKey: 'docxSize' },
];

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function Documents() {
  const [data, setData] = useState(null); // { categories, documents } once loaded
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(ALL);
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
  async function download(doc, { kind, fileKey }) {
    const file = doc[fileKey];
    const name = `${doc.title}.${kind}`;
    try {
      const res = await fetch(`/api/documents/${encodeURIComponent(file)}`);
      if (!res.ok) throw new Error('missing');
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setDone((prev) => new Set(prev).add(file));
      show('ok', `กำลังดาวน์โหลด ${name}`);
    } catch {
      show('error', 'ไม่พบไฟล์ ลองใหม่อีกครั้งหรือติดต่อเรา');
    }
  }

  const words = query.trim().toLowerCase();
  const matches = (data?.documents ?? []).filter(
    (d) => String(d.title ?? '').toLowerCase().includes(words) && (category === ALL || d.category === category),
  );
  const shown = (data?.categories ?? []).filter((c) => category === ALL || c === category);

  return (
    <div className="page docs-page">
      {/* Desktop navigation (D7). Phones get the back bar below instead (M7). */}
      <header className="site-nav">
        <Link to="/">
          <img className="logo" src={logo} alt="หน้าแรก" width="84" height="38" />
        </Link>
        <nav className="site-nav-links" aria-label="เมนูหลัก">
          <Link to="/reviews">รีวิววิชา</Link>
          <Link to="/documents" aria-current="page">เอกสาร</Link>
          <a href="https://shop.cpesu.com" target="_blank" rel="noopener noreferrer">
            ร้านค้า <img src={externalIcon} alt="" width="14" height="14" />
          </a>
          <Link to="/contact">ติดต่อเรา</Link>
          {SHOW_LOGIN && <Link className="login" to="/login">เข้าสู่ระบบ</Link>}
        </nav>
      </header>

      <main className="docs">
        <div className="docs-top">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>เอกสาร</h1>
        </div>

        <label className="search">
          <span className="search-icon">
            <img src={searchIcon} alt="" width="15.0833" height="15.0833" />
          </span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาเอกสาร" aria-label="ค้นหาเอกสารตามชื่อ" />
        </label>

        {data && (
          <div className="chips" role="group" aria-label="หมวดเอกสาร">
            {[ALL, ...data.categories].map((c) => (
              <button key={c} type="button" className="chip" aria-pressed={category === c}
                onClick={() => setCategory(c)}>
                {c}
              </button>
            ))}
          </div>
        )}

        {failed && <p className="docs-note">โหลดรายการเอกสารไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p>}
        {!data && !failed && <p className="docs-note">กำลังโหลด…</p>}
        {data && matches.length === 0 && (
          <p className="docs-note">ไม่พบเอกสาร{words && `ที่ตรงกับ “${query.trim()}”`}</p>
        )}

        {shown.map((c) => {
          const rows = matches.filter((d) => d.category === c);
          if (rows.length === 0) return null;
          return (
            <section key={c} className="doc-group">
              <h2>{c}</h2>
              <ul>
                {rows.flatMap((doc) =>
                  TYPES.filter((type) => doc[type.fileKey]).map((type) => {
                    const file = doc[type.fileKey];
                    const size = doc[type.sizeKey];
                    const isDone = done.has(file);
                    return (
                      <li key={file}>
                        <button type="button" className="doc" onClick={() => download(doc, type)}>
                          <span className={`doc-tile ${type.kind}`} aria-hidden="true">{type.tile}</span>
                          <span className="doc-text">
                            <strong>{doc.title}</strong>
                            <span>{`${type.name} · ${size === null ? 'ไม่พบไฟล์' : formatSize(size)}`}</span>
                          </span>
                          <span className="doc-action">
                            <img src={isDone ? checkIcon : downloadIcon} width="22" height="22"
                              alt={isDone ? 'ดาวน์โหลดแล้ว' : 'ดาวน์โหลด'} />
                          </span>
                        </button>
                      </li>
                    );
                  }),
                )}
              </ul>
            </section>
          );
        })}

        {data && matches.length > 0 && <p className="docs-hint">แตะที่เอกสารเพื่อดาวน์โหลดไฟล์</p>}
      </main>

      <div className="toast-area" role="status" aria-live="polite">
        {toast && (
          <p className={`toast ${toast.kind}`}>
            <img src={toast.kind === 'ok' ? toastCheckIcon : warningIcon} alt="" width="20" height="20" />
            {toast.text}
          </p>
        )}
      </div>
    </div>
  );
}
