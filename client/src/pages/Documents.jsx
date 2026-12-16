import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';
import backIcon from '../assets/icons/back.svg';
import searchIcon from '../assets/icons/search.svg';
import fileIcon from '../assets/icons/file.svg';
import downloadIcon from '../assets/icons/download.svg';
import checkIcon from '../assets/icons/check.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';
import externalIcon from '../assets/icons/external.svg';
import { SHOW_LOGIN } from '../config.js';

// Documents page (#12, DO-1). Figma: M7, M7b, M7c (phone), D7, D7b, D7c (desktop).
// The list and the files come from /documents in the repo, through /api/documents.

const ALL = 'ทั้งหมด';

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
  // kind is 'pdf' (tapping the row) or 'docx' (the Word button).
  async function download(doc, kind) {
    const file = kind === 'docx' ? doc.docx : doc.file;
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
                {rows.map((doc) => {
                  const isDone = done.has(doc.file);
                  const wordDone = doc.docx && done.has(doc.docx);
                  return (
                    // The whole card is the PDF button (doc-hit covers it). The Word
                    // button sits on top, so the two buttons aren't nested.
                    <li key={doc.file} className="doc">
                      <button type="button" className="doc-hit" onClick={() => download(doc, 'pdf')}
                        aria-label={`ดาวน์โหลด ${doc.title} (PDF)${isDone ? ' ดาวน์โหลดแล้ว' : ''}`} />
                      <span className="doc-tile" aria-hidden="true">
                        <img src={fileIcon} alt="" width="22" height="22" />
                      </span>
                      <span className="doc-text" aria-hidden="true">
                        <strong>{doc.title}</strong>
                        <span>{doc.size === null ? 'PDF · ไม่พบไฟล์' : `PDF · ${formatSize(doc.size)}`}</span>
                      </span>
                      {doc.docx && (
                        <button type="button" className="doc-word" onClick={() => download(doc, 'docx')}
                          aria-label={`ดาวน์โหลด ${doc.title} (Word)${wordDone ? ' ดาวน์โหลดแล้ว' : ''}`}>
                          Word
                          {wordDone && <img src={checkIcon} alt="" width="16" height="16" />}
                        </button>
                      )}
                      <span className="doc-action" aria-hidden="true">
                        <img src={isDone ? checkIcon : downloadIcon} alt="" width="22" height="22" />
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {data && matches.length > 0 && <p className="docs-hint">แตะที่เอกสารเพื่อดาวน์โหลดไฟล์ PDF</p>}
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
