import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import SiteNav from '../components/SiteNav.jsx';
import backIcon from '../assets/icons/back.svg';
import downIcon from '../assets/icons/down.svg';

// Contact us (#13, CO-1 to CO-4). Figma: M8, M8b (phone), D8 (desktop).
// Sends to /api/contact, which emails the union inbox with Reply set to the student.

const TOPICS = ['ทั่วไป', 'รีวิววิชา', 'อื่น ๆ'];
const MAX_FILES = 3;
const MAX_TOTAL = 10 * 1024 * 1024;
const ACCEPT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const EXTS = ['pdf', 'jpg', 'jpeg', 'png'];

// Messages for what the server can answer.
const ERRORS = {
  'bad email': 'กรุณาใส่อีเมลให้ถูกต้อง',
  'bad topic': 'กรุณาเลือกเรื่อง',
  'bad message': 'กรุณาพิมพ์ข้อความ',
  'message too long': 'ข้อความยาวเกิน 5,000 ตัวอักษร',
  'too many files': `แนบได้สูงสุด ${MAX_FILES} ไฟล์`,
  'files too large': 'ไฟล์รวมกันต้องไม่เกิน 10 MB',
  'bad file type': 'แนบได้เฉพาะไฟล์ PDF, JPG หรือ PNG',
  'too many messages': 'ส่งข้อความบ่อยเกินไป กรุณาลองใหม่ภายหลัง',
  'email not set up': 'ระบบส่งข้อความยังไม่พร้อม กรุณาติดต่อเราทาง Facebook',
};
const FALLBACK = 'ส่งข้อความไม่สำเร็จ ลองใหม่อีกครั้ง';

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const extOf = (name) => name.split('.').pop().toLowerCase();

export default function Contact() {
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('');
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const startedAt = useRef(Date.now());
  const picker = useRef();

  useEffect(() => {
    document.title = 'ติดต่อเรา · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  function addFiles(list) {
    const picked = [...list];
    const next = [...files, ...picked];
    if (picked.some((f) => !ACCEPT[f.type] && !EXTS.includes(extOf(f.name)))) {
      setError(ERRORS['bad file type']);
    } else if (next.length > MAX_FILES) {
      setError(ERRORS['too many files']);
    } else if (next.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) {
      setError(ERRORS['files too large']);
    } else {
      setError('');
      setFiles(next);
    }
    picker.current.value = ''; // lets the same file be picked again after removing it
  }

  async function send(e) {
    e.preventDefault();
    if (sending) return;
    setError('');
    const form = new FormData(e.currentTarget);
    // Time spent on the form, measured on this device's clock only.
    form.set('elapsed', String(Date.now() - startedAt.current));
    form.delete('files');
    for (const f of files) form.append('files', f, f.name);
    setSending(true);
    try {
      const res = await fetch('/api/contact', { method: 'POST', body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error);
      setSentTo(email.trim());
      window.scrollTo(0, 0);
    } catch (err) {
      setError(ERRORS[err.message] ?? FALLBACK);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page form-page">
      <SiteNav current="/contact" />
      <main className="contact">
        <div className="page-top">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>ติดต่อเรา</h1>
        </div>

        {sentTo ? (
          <>
            <div className="sent" role="status">
              <h2>ส่งข้อความแล้ว</h2>
              <p>เราจะตอบกลับที่ {sentTo}</p>
            </div>
            <Link className="text-link" to="/">กลับหน้าแรก →</Link>
          </>
        ) : (
          <form className="contact-form" onSubmit={send}>
            <p className="lead">ส่งข้อความถึงองค์กรนักศึกษา CPE แล้วเราจะตอบกลับทางอีเมล</p>

            <div className="field">
              <label htmlFor="c-email">อีเมลของคุณ</label>
              <input id="c-email" name="email" type="email" required autoComplete="email"
                maxLength={254} placeholder="name@mail.kmutt.ac.th" aria-describedby="c-email-hint"
                value={email} onChange={(e) => setEmail(e.target.value)} />
              <p id="c-email-hint" className="hint">เราจะตอบกลับที่อีเมลนี้</p>
            </div>

            <div className="field">
              <label htmlFor="c-topic">เรื่อง</label>
              <div className="select">
                <select id="c-topic" name="topic" required value={topic}
                  onChange={(e) => setTopic(e.target.value)} data-empty={topic === '' || undefined}>
                  <option value="" disabled>เลือกเรื่อง</option>
                  {TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
                <img src={downIcon} alt="" width="18" height="18" />
              </div>
            </div>

            <div className="field">
              <label htmlFor="c-message">ข้อความ</label>
              <textarea id="c-message" name="message" required maxLength={5000}
                placeholder="พิมพ์ข้อความ" value={message} onChange={(e) => setMessage(e.target.value)} />
            </div>

            <div className="field">
              <span className="label" id="c-files-label">ไฟล์แนบ (ไม่บังคับ)</span>
              {files.length < MAX_FILES && (
                <button type="button" className="add-file" aria-describedby="c-files-hint"
                  onClick={() => picker.current.click()}>
                  + แนบไฟล์
                </button>
              )}
              <input ref={picker} type="file" name="files" multiple hidden
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={(e) => addFiles(e.target.files)} />
              {files.length > 0 && (
                <ul className="files" aria-labelledby="c-files-label">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`}>
                      <span>{f.name} · {formatSize(f.size)}</span>
                      <button type="button" aria-label={`เอา ${f.name} ออก`}
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}>✕</button>
                    </li>
                  ))}
                </ul>
              )}
              <p id="c-files-hint" className="hint">PDF, JPG หรือ PNG · สูงสุด 3 ไฟล์ รวมไม่เกิน 10 MB</p>
            </div>

            {/* Spam trap: hidden from people, so only bots fill it in. */}
            <div className="trap" aria-hidden="true">
              <label>เว็บไซต์ <input name="website" tabIndex={-1} autoComplete="off" /></label>
            </div>

            {error && <p className="form-error" role="alert">{error}</p>}

            <button type="submit" className="button" disabled={sending}>
              {sending ? 'กำลังส่ง…' : 'ส่งข้อความ'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
