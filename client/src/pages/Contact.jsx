import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import SiteNav from '../components/SiteNav.jsx';
import backIcon from '../assets/icons/back.svg';
import downIcon from '../assets/icons/down.svg';
import {
  DOCUMENT_TOPIC,
  TOPICS,
  MAX_MESSAGE,
  isEmail,
  isKmuttEmail,
  cleanMessage,
} from '../../../shared/contact-rules.js';

// Contact us (#13, CO-1 to CO-4). Figma: M8, M8b (phone), D8 (desktop).
// Sends to /api/contact, which emails the union inbox with Reply set to the student.

const MAX_FILES = 3;
const MAX_TOTAL = 10 * 1024 * 1024;
const ACCEPT = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const EXTS = ['pdf', 'jpg', 'jpeg', 'png'];

// Field checks, shown in red under each field. A warning is grey and
// doesn't stop the message from being sent.
const FIELD_TEXT = {
  emailEmpty: 'กรุณาใส่อีเมลของคุณ',
  emailBad: 'รูปแบบอีเมลไม่ถูกต้อง เช่น name@kmutt.ac.th หรือ name@mail.kmutt.ac.th',
  emailNotKmutt: 'อีเมลนี้ไม่ใช่อีเมล KMUTT แต่ยังส่งได้ตามปกติ',
  topicEmpty: 'กรุณาเลือกเรื่อง',
  messageEmpty: 'กรุณาพิมพ์ข้อความ',
  messageLong: 'ข้อความยาวเกินไป กรุณาย่อให้ไม่เกิน 5,000 ตัวอักษร',
};
const FIELDS = ['email', 'topic', 'message']; // page order, for moving to the first problem
const COUNTER_FROM = 4500;

// Returns { error } or { warning } or {} for one field.
function check(field, value) {
  if (field === 'email') {
    const v = value.trim();
    if (!v) return { error: FIELD_TEXT.emailEmpty };
    if (!isEmail(v)) return { error: FIELD_TEXT.emailBad };
    if (!isKmuttEmail(v)) return { warning: FIELD_TEXT.emailNotKmutt };
  }
  if (field === 'topic' && !TOPICS.includes(value)) return { error: FIELD_TEXT.topicEmpty };
  if (field === 'message') {
    const v = cleanMessage(value);
    if (!v) return { error: FIELD_TEXT.messageEmpty };
    if (v.length > MAX_MESSAGE) return { error: FIELD_TEXT.messageLong };
  }
  return {};
}

// Server answers that belong to one field.
const SERVER_FIELD = {
  'bad email': ['email', FIELD_TEXT.emailBad],
  'bad topic': ['topic', FIELD_TEXT.topicEmpty],
  'bad message': ['message', FIELD_TEXT.messageEmpty],
  'message too long': ['message', FIELD_TEXT.messageLong],
};

// Other server answers, shown above the send button.
const ERRORS = {
  'attachment required': 'กรุณาแนบไฟล์อย่างน้อย 1 ไฟล์',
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
  const [checks, setChecks] = useState({}); // field -> { error } or { warning }
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState(null);
  const startedAt = useRef(Date.now());
  const picker = useRef();
  const refs = { email: useRef(), topic: useRef(), message: useRef() };
  const values = { email, topic, message };
  const setters = { email: setEmail, topic: setTopic, message: setMessage };

  const setCheck = (field, result) => setChecks((prev) => ({ ...prev, [field]: result }));

  // Checks a field when the person leaves it.
  const onBlur = (field) => () => setCheck(field, check(field, values[field]));

  // While typing, update a field only once it shows something, so a message
  // clears as soon as it's fixed but nothing new appears mid-typing.
  const onChange = (field) => (e) => {
    setters[field](e.target.value);
    if (field === 'topic' && error === ERRORS['attachment required']) setError('');
    if (checks[field]?.error || checks[field]?.warning || field === 'topic') {
      setCheck(field, check(field, e.target.value));
    }
  };

  // Props that link a field to its message for screen readers.
  const describe = (field, hintId) => {
    const c = checks[field] ?? {};
    const ids = [
      hintId,
      (c.error || c.warning) && `c-${field}-msg`,
      field === 'message' && showCounter && 'c-message-count',
    ];
    return {
      'aria-invalid': c.error ? true : undefined,
      'aria-describedby': ids.filter(Boolean).join(' ') || undefined,
    };
  };
  const fieldMessage = (field) => {
    const c = checks[field] ?? {};
    if (c.error)
      return (
        <p id={`c-${field}-msg`} className="field-error">
          {c.error}
        </p>
      );
    if (c.warning)
      return (
        <p id={`c-${field}-msg`} className="field-warning">
          {c.warning}
        </p>
      );
    return null;
  };

  const length = cleanMessage(message).length;
  const showCounter = length >= COUNTER_FROM;

  useEffect(() => {
    document.title = 'ติดต่อเรา CPE Student Union';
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

  // Signed in: fill the email if the box is still empty. It stays editable.
  useEffect(() => {
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => me?.email && setEmail((typed) => typed || me.email))
      .catch(() => {});
  }, []);

  async function send(e) {
    e.preventDefault();
    if (sending) return;
    setError('');
    const results = Object.fromEntries(FIELDS.map((f) => [f, check(f, values[f])]));
    setChecks(results);
    const first = FIELDS.find((f) => results[f].error);
    if (first) {
      refs[first].current.focus();
      return;
    }
    if (topic === DOCUMENT_TOPIC && files.length === 0) {
      setError(ERRORS['attachment required']);
      return;
    }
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
      const onField = SERVER_FIELD[err.message];
      if (onField) {
        setCheck(onField[0], { error: onField[1] });
        refs[onField[0]].current.focus();
      } else {
        setError(ERRORS[err.message] ?? FALLBACK);
      }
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
            <Link className="text-link" to="/">
              กลับหน้าแรก →
            </Link>
          </>
        ) : (
          <form className="contact-form" onSubmit={send} noValidate>
            <p className="lead">ส่งข้อความถึงองค์กรนักศึกษาวิศวกรรมคอมพิวเตอร์ เราจะตอบกลับหาคุณผ่านทางอีเมล</p>

            <div className="field">
              <label htmlFor="c-email">อีเมลของคุณ</label>
              <input
                ref={refs.email}
                id="c-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                placeholder="name@kmutt.ac.th หรือ name@mail.kmutt.ac.th"
                {...describe('email', 'c-email-hint')}
                value={email}
                onChange={onChange('email')}
                onBlur={onBlur('email')}
              />
              {fieldMessage('email')}
              <p id="c-email-hint" className="hint">
                เราจะตอบกลับที่อีเมลนี้
              </p>
            </div>

            <div className="field">
              <label htmlFor="c-topic">เรื่อง</label>
              <div className="select">
                <select
                  ref={refs.topic}
                  id="c-topic"
                  name="topic"
                  required
                  value={topic}
                  {...describe('topic')}
                  data-empty={topic === '' || undefined}
                  onChange={onChange('topic')}
                  onBlur={onBlur('topic')}
                >
                  <option value="" disabled>
                    เลือกเรื่อง
                  </option>
                  {TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <img src={downIcon} alt="" width="18" height="18" />
              </div>
              {fieldMessage('topic')}
            </div>

            <div className="field">
              <label htmlFor="c-message">ข้อความ</label>
              {/* No maxLength: a long paste is shown in full, with a counter, not cut. */}
              <textarea
                ref={refs.message}
                id="c-message"
                name="message"
                required
                placeholder="พิมพ์ข้อความ"
                {...describe('message')}
                value={message}
                onChange={onChange('message')}
                onBlur={onBlur('message')}
              />
              {fieldMessage('message')}
              {showCounter && (
                <p id="c-message-count" className={`counter${length > MAX_MESSAGE ? ' over' : ''}`}>
                  {length.toLocaleString('en-US')} / {MAX_MESSAGE.toLocaleString('en-US')}
                </p>
              )}
            </div>

            <div className="field">
              <span className="label" id="c-files-label">
                ไฟล์แนบ {topic === DOCUMENT_TOPIC ? '(อย่างน้อย 1 ไฟล์)' : '(ไม่บังคับ)'}
              </span>
              {files.length < MAX_FILES && (
                <button
                  type="button"
                  className="add-file"
                  aria-describedby="c-files-hint"
                  onClick={() => picker.current.click()}
                >
                  + แนบไฟล์
                </button>
              )}
              <input
                ref={picker}
                type="file"
                name="files"
                multiple
                hidden
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                onChange={(e) => addFiles(e.target.files)}
              />
              {files.length > 0 && (
                <ul className="files" aria-labelledby="c-files-label">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`}>
                      <span>
                        {f.name} · {formatSize(f.size)}
                      </span>
                      <button
                        type="button"
                        aria-label={`เอา ${f.name} ออก`}
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <p id="c-files-hint" className="hint">
                PDF, JPG หรือ PNG · สูงสุด 3 ไฟล์ รวมไม่เกิน 10 MB
              </p>
            </div>

            {/* Spam trap: hidden from people, so only bots fill it in. */}
            <div className="trap" aria-hidden="true">
              <label>
                เว็บไซต์ <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="button" disabled={sending}>
              {sending ? 'กำลังส่ง…' : 'ส่งข้อความ'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
