import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import SiteNav from '../components/SiteNav.jsx';
import SignInSheet from '../components/SignInSheet.jsx';
import { Stars } from '../components/Stars.jsx';
import backIcon from '../assets/icons/back.svg';
import editIcon from '../assets/icons/edit.svg';
import trashIcon from '../assets/icons/trash.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';

// My reviews (CR-10). A basic list for #15, so a student can see, edit and
// delete what they posted. #22 builds the full page.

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
  const [confirm, setConfirm] = useState(null); // the review being deleted
  const [sheet, setSheet] = useState(false);
  const dialog = useRef();
  const toastTimer = useRef();

  function show(kind, text) {
    clearTimeout(toastTimer.current);
    setToast({ kind, text });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  useEffect(() => {
    document.title = 'รีวิวของฉัน · CPE Student Union';
    fetch('/api/me').then((r) => r.json()).then(setMe).catch(() => setMe({ available: false }));
    return () => { document.title = 'CPE Student Union'; clearTimeout(toastTimer.current); };
  }, []);

  // A toast passed from the write page ("posted"), shown once.
  useEffect(() => {
    if (!location.state?.toast) return;
    show('ok', location.state.toast);
    navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);

  useEffect(() => {
    if (!me?.signedIn) return;
    fetch('/api/reviews/mine')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setReviews(d.reviews))
      .catch(() => setFailed(true));
  }, [me]);

  useEffect(() => {
    if (confirm && !dialog.current.open) dialog.current.showModal();
  }, [confirm]);

  async function remove() {
    const review = confirm;
    dialog.current.close();
    const res = await fetch(`/api/reviews/${review.id}`, { method: 'DELETE' }).catch(() => null);
    if (res?.status === 204) {
      setReviews((list) => list.filter((r) => r.id !== review.id));
      show('ok', 'ลบรีวิวแล้ว');
    } else {
      show('error', 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง');
    }
  }

  let body;
  if (!me || (me.signedIn && !reviews && !failed)) {
    body = <p className="hint">กำลังโหลด…</p>;
  } else if (!me.available) {
    body = <p className="lead">ระบบรีวิวยังไม่เปิด</p>;
  } else if (!me.signedIn) {
    body = (
      <div className="sent">
        <h2>เข้าสู่ระบบเพื่อดูรีวิวของคุณ</h2>
        <button type="button" className="button" onClick={() => setSheet(true)}>เข้าสู่ระบบ</button>
      </div>
    );
  } else if (failed) {
    body = <p className="form-error" role="alert">โหลดรีวิวไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p>;
  } else if (reviews.length === 0) {
    body = (
      <div className="sent">
        <h2>ยังไม่มีรีวิว</h2>
        <p>รีวิวที่คุณเขียนจะอยู่ที่นี่ แก้ไขหรือลบได้ตลอด</p>
      </div>
    );
  } else {
    body = (
      <ul className="my-reviews">
        {reviews.map((r) => (
          <li key={r.id} className="my-review">
            <p className="review-course"><strong>{r.course.code}</strong> {r.course.name}</p>
            <div className="review-meta">
              <Stars rating={r.rating} />
              <span>{[r.lecturer?.name, `${r.term}/${r.academicYear}`].filter(Boolean).join(' · ')}</span>
              {STATUS[r.status] && <span className="status-tag">{STATUS[r.status]}</span>}
            </div>
            <p className="review-text">{r.comment}</p>
            <div className="own-actions">
              {r.status !== 'REMOVED' && (
                <Link className="edit" to={`/my-reviews/${r.id}/edit`}>
                  <img src={editIcon} alt="" width="18" height="18" /> แก้ไข
                </Link>
              )}
              <button type="button" className="delete" onClick={() => setConfirm(r)}>
                <img src={trashIcon} alt="" width="18" height="18" /> ลบ
              </button>
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="page form-page">
      <SiteNav current="/my-reviews" />
      <main className="write mine">
        <div className="page-top">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>รีวิวของฉัน</h1>
        </div>
        {body}
        {me?.signedIn && (
          <div className="fixed-button">
            <Link className="button" to="/reviews/write">เขียนรีวิว</Link>
          </div>
        )}
      </main>

      <dialog ref={dialog} className="confirm" aria-labelledby="confirm-title" onClose={() => setConfirm(null)}>
        <h2 id="confirm-title">ลบรีวิวนี้?</h2>
        <p>ลบแล้วกู้คืนไม่ได้</p>
        <div className="confirm-actions">
          <button type="button" className="cancel" onClick={() => dialog.current.close()}>ยกเลิก</button>
          <button type="button" className="danger" onClick={remove}>ลบรีวิว</button>
        </div>
      </dialog>

      <div className="toast-area" role="status" aria-live="polite">
        {toast && (
          <p className={`toast ${toast.kind}`}>
            <img src={toast.kind === 'ok' ? toastCheckIcon : warningIcon} alt="" width="20" height="20" />
            {toast.text}
          </p>
        )}
      </div>
      {sheet && <SignInSheet returnTo="/my-reviews" onClose={() => setSheet(false)} />}
    </div>
  );
}
