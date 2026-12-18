import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { canWrite } from '../account.js';
import AuthButton from '../components/AuthButton.jsx';
import { DeleteDialog, OwnActions } from '../components/OwnReview.jsx';
import SiteNav from '../components/SiteNav.jsx';
import SignInSheet from '../components/SignInSheet.jsx';
import { Stars } from '../components/Stars.jsx';
import { takeMessage } from '../history.js';
import backIcon from '../assets/icons/back.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';
import { useFadeOut } from '../motion.js';

// My reviews (#22, CR-10, MP-5): only the signed-in author's, with edit and
// delete. Figma: M11, M11b, M11c (phone), D11, D11b, D11c (desktop).

// "16 ธ.ค. 2569". postedOn is a date with no time, so read it as UTC.
const postedDate = new Intl.DateTimeFormat('th-TH', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const STATUS = {
  HIDDEN: 'ซ่อนอยู่ระหว่างตรวจสอบ',
  REMOVED: 'ถูกลบโดยผู้ดูแล',
};

export default function MyReviews() {
  const location = useLocation();
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState(null);
  const [shownToast, toastLeaving, toastRef] = useFadeOut(toast);
  const [confirm, setConfirm] = useState(null); // the review being deleted
  const [sheet, setSheet] = useState(false);
  const toastTimer = useRef();

  function show(kind, text) {
    clearTimeout(toastTimer.current);
    setToast({ kind, text });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => {
    document.title = 'รีวิวของฉัน · CPE Student Union';
    fetch('/api/me')
      .then((r) => r.json())
      .then(setMe)
      .catch(() => setMe({ available: false }));
    return () => {
      document.title = 'CPE Student Union';
      clearTimeout(toastTimer.current);
    };
  }, []);

  // A toast from the edit page ("saved"), shown once.
  useEffect(() => {
    const message = location.state?.toast ?? takeMessage();
    if (!message) return;
    show('ok', message.text);
    if (location.state?.toast) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    if (!me?.signedIn) return;
    fetch('/api/reviews/mine')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setReviews(d.reviews))
      .catch(() => setFailed(true));
  }, [me]);

  function deleted(ok, id) {
    if (!ok) return show('error', 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
    setReviews((list) => list.filter((r) => r.id !== id));
    show('ok', 'ลบรีวิวแล้ว');
  }

  let body;
  if (!me || (me.signedIn && !reviews && !failed)) {
    body = <p className="hint">กำลังโหลด…</p>;
  } else if (!me.available) {
    body = <p className="lead">ระบบรีวิวยังไม่เปิด</p>;
  } else if (me.readOnly && !me.signedIn) {
    body = <p className="lead">ระบบเขียนรีวิวปิดชั่วคราว</p>;
  } else if (!me.signedIn) {
    body = (
      <div className="sent">
        <h2>เข้าสู่ระบบเพื่อดูรีวิวของคุณ</h2>
        <button type="button" className="button" onClick={() => setSheet(true)}>
          เข้าสู่ระบบ
        </button>
      </div>
    );
  } else if (failed) {
    body = (
      <p className="form-error" role="alert">
        โหลดรีวิวไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง
      </p>
    );
  } else if (reviews.length === 0) {
    body = (
      <div className="mine-empty">
        <span className="mine-empty-icon">
          <svg
            width="34"
            height="34"
            viewBox="0 0 21 21"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M1.75 3.5H7a3.5 3.5 0 0 1 3.5 3.5v11.375a2.625 2.625 0 0 0-2.625-2.625H1.75Z" />
            <path d="M19.25 3.5H14A3.5 3.5 0 0 0 10.5 7v11.375a2.625 2.625 0 0 1 2.625-2.625h6.125Z" />
          </svg>
        </span>
        <h2>ยังไม่มีรีวิว</h2>
        <p>รีวิวแรกของคุณจะช่วยรุ่นน้องได้เยอะเลย!</p>
        {/* The course picker, until #21 builds the all-courses page. */}
        <Link className="button" to="/reviews/all">
          ดูวิชาทั้งหมด
        </Link>
      </div>
    );
  } else {
    body = (
      <ul className="my-reviews">
        {reviews.map((r) => (
          <li key={r.id} className="my-review">
            <p className="review-course">
              <Link to={`/courses/${r.course.id}`}>
                <strong>{r.course.code}</strong> {r.course.name}
              </Link>
            </p>
            <div className="review-meta">
              <Stars rating={r.rating} />
              <span>
                {[r.lecturer?.name, `${r.term}/${r.academicYear}`].filter(Boolean).join(' · ')}
              </span>
              <span>โพสต์ {postedDate.format(new Date(r.postedOn))}</span>
              {STATUS[r.status] && <span className="status-tag">{STATUS[r.status]}</span>}
            </div>
            <p className="review-text">{r.comment}</p>
            <OwnActions review={r} onDelete={setConfirm} canEdit={canWrite(me)} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="page form-page">
      <SiteNav current="/reviews" />
      <main className="write mine">
        <div className="page-top">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>รีวิวของฉัน</h1>
          {/* Phones have no navbar, so the account button sits here (M11). */}
          <span className="mine-account">
            <AuthButton reportProblem={false} />
          </span>
        </div>
        {body}
        {/* Not in M11. This page has no menu on phones, so it is the way on. */}
        {canWrite(me) && me.signedIn && reviews?.length > 0 && (
          <div className="fixed-button">
            <Link className="button" to="/reviews/write">
              เขียนรีวิว
            </Link>
          </div>
        )}
      </main>

      <DeleteDialog review={confirm} onClose={() => setConfirm(null)} onDone={deleted} />

      <div className="toast-area" role="status" aria-live="polite">
        {shownToast && (
          <p ref={toastRef} className={`toast ${shownToast.kind}${toastLeaving ? ' leaving' : ''}`}>
            <img
              src={shownToast.kind === 'ok' ? toastCheckIcon : warningIcon}
              alt=""
              width="20"
              height="20"
            />
            {shownToast.text}
          </p>
        )}
      </div>
      {sheet && <SignInSheet returnTo="/my-reviews" onClose={() => setSheet(false)} />}
    </div>
  );
}
