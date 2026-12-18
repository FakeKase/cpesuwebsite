import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import AuthButton from '../components/AuthButton.jsx';
import SignInSheet from '../components/SignInSheet.jsx';
import UnmaskSheet from '../components/UnmaskSheet.jsx';
import { useFadeOut } from '../motion.js';
import logo from '../assets/logo.png';
import flagOrangeIcon from '../assets/icons/flag-orange.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';

// Moderator admin queue and identity access log (#17, MP-4, MP-5, MP-7, MP-8).
// Figma: D15 Moderator admin · reported reviews.

function formatTerm(term, academicYear) {
  if (term && academicYear) return `${term}/${academicYear}`;
  if (academicYear) return String(academicYear);
  return '';
}

function formatDateTime(iso) {
  if (!iso) return '';
  return new Intl.DateTimeFormat('th-TH', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Bangkok',
  }).format(new Date(iso));
}

export default function Admin() {
  const location = useLocation();
  const [me, setMe] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'signed-out' | 'forbidden' | 'ok' | 'error'
  const [reviews, setReviews] = useState([]);
  const [logs, setLogs] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [unmaskTarget, setUnmaskTarget] = useState(null);
  const [signInOpen, setSignInOpen] = useState(false);

  const [toast, setToast] = useState(null);
  const [shownToast, toastLeaving, toastRef] = useFadeOut(toast);
  const toastTimer = useRef();

  function show(next) {
    clearTimeout(toastTimer.current);
    setToast(next);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const loadQueue = useCallback(async (account, signal) => {
    const res = await fetch('/api/admin/reports', { signal });
    if (res.status === 401) {
      setStatus('signed-out');
      return;
    }
    if (res.status === 403) {
      setStatus('forbidden');
      return;
    }
    if (!res.ok) throw new Error('failed');
    const data = await res.json();
    setReviews(data.reviews ?? []);

    if (account?.keyHolder) {
      const logRes = await fetch('/api/admin/identity-logs', { signal });
      if (logRes.ok) {
        const logData = await logRes.json();
        setLogs(logData.logs ?? []);
      }
    }
    setStatus('ok');
  }, []);

  const refreshLogs = useCallback(async () => {
    const logRes = await fetch('/api/admin/identity-logs').catch(() => null);
    if (logRes?.ok) {
      const logData = await logRes.json();
      setLogs(logData.logs ?? []);
    }
  }, []);

  useEffect(() => {
    document.title = 'ผู้ดูแล · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    fetch('/api/me', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (account) => {
        setMe(account);
        if (!account?.signedIn) {
          setStatus('signed-out');
          return;
        }
        if (!account.moderator && !account.keyHolder) {
          setStatus('forbidden');
          return;
        }
        await loadQueue(account, controller.signal);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') setStatus('error');
      });
    return () => controller.abort();
  }, [loadQueue]);

  async function decide(reviewId, action) {
    if (busyId === reviewId) return;
    setBusyId(reviewId);
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(reviewId)}/${action}`, {
        method: 'POST',
      }).catch(() => null);
      if (res?.status === 409) {
        show({ kind: 'error', text: 'รีวิวนี้ถูกจัดการไปแล้ว' });
        await loadQueue(me);
        return;
      }
      if (!res?.ok) {
        show({ kind: 'error', text: 'ดำเนินการไม่สำเร็จ ลองใหม่อีกครั้ง' });
        return;
      }
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      show({
        kind: 'ok',
        text: action === 'restore' ? 'กู้คืนรีวิวแล้ว' : 'ลบรีวิวออกจากหน้าวิชาแล้ว',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="page admin-page">
      <header className="admin-bar">
        <Link to="/">
          <img className="logo" src={logo} alt="หน้าแรก" width="84" height="38" />
        </Link>
        <span className="admin-tag">ผู้ดูแล</span>
        <div className="admin-spacer" />
        <AuthButton staff />
      </header>

      <main className="admin-main">
        {status === 'loading' && <p className="course-note">กำลังโหลด…</p>}

        {status === 'signed-out' && (
          <div className="admin-state">
            <h1>หน้าผู้ดูแล</h1>
            <p className="course-note">เข้าสู่ระบบด้วยบัญชี KMUTT ที่มีสิทธิ์ผู้ดูแลเพื่อดูรีวิวที่ถูกรายงาน</p>
            <button type="button" className="login" onClick={() => setSignInOpen(true)}>
              เข้าสู่ระบบ
            </button>
          </div>
        )}

        {status === 'forbidden' && (
          <div className="admin-state">
            <h1>ไม่มีสิทธิ์เข้าถึงหน้านี้</h1>
            <p className="course-note">หน้านี้เปิดให้เฉพาะผู้ดูแลระบบหรือผู้ถือกุญแจเท่านั้น</p>
            <Link className="text-link" to="/reviews">
              กลับไปหน้ารีวิววิชา
            </Link>
          </div>
        )}

        {status === 'error' && <p className="course-note">โหลดรายการไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p>}

        {status === 'ok' && (
          <>
            <div className="admin-head">
              <h1>รีวิวที่ถูกรายงาน</h1>
              <span className="admin-count">รอตรวจสอบ {reviews.length}</span>
            </div>

            {reviews.length === 0 ? (
              <div className="admin-empty">
                <p>ไม่มีรีวิวที่รอตรวจสอบในขณะนี้</p>
              </div>
            ) : (
              <ul className="admin-list">
                {reviews.map((r) => {
                  const meta = [
                    r.lecturer?.name,
                    formatTerm(r.term, r.academicYear),
                    r.source === 'PADLET'
                      ? r.postedYear
                        ? `จาก Padlet · ${r.postedYear}`
                        : 'จาก Padlet'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');

                  return (
                    <li key={r.id} className="admin-card">
                      <div className="admin-card-head">
                        <div className="admin-course">
                          {r.course.code && (
                            <strong className="admin-course-code">{r.course.code}</strong>
                          )}
                          <span className="admin-course-name">{r.course.name}</span>
                          {meta && <span className="admin-course-meta">{meta}</span>}
                          {r.status === 'VISIBLE' && (
                            <span className="padlet-tag">เคยกู้คืนแล้ว · ยังแสดงอยู่</span>
                          )}
                          {r.ownerDeleted && <span className="padlet-tag">ผู้เขียนลบแล้ว</span>}
                        </div>
                        <span className="admin-report-count">รายงาน {r.reportCount} ครั้ง</span>
                      </div>

                      <p className="review-comment">
                        <span className="review-comment-full">{r.comment}</span>
                      </p>

                      <div className="admin-reasons">
                        {r.reports.map((rep) => (
                          <div key={rep.id} className="admin-reason-row">
                            <img src={flagOrangeIcon} alt="" width="16" height="16" />
                            <span className="admin-reason-text">{rep.reason}</span>
                            <span className="admin-reason-detail">
                              · {rep.details || 'ไม่มีรายละเอียด'}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="admin-actions">
                        {me?.keyHolder && r.source === 'SITE' && (
                          <button
                            type="button"
                            className="admin-unmask"
                            onClick={() => setUnmaskTarget(r)}
                          >
                            ดูตัวตนผู้เขียน
                          </button>
                        )}
                        {me?.moderator && (
                          <div className="admin-decisions">
                            <button
                              type="button"
                              className="admin-restore"
                              disabled={busyId === r.id}
                              onClick={() => decide(r.id, 'restore')}
                            >
                              กู้คืน
                            </button>
                            <button
                              type="button"
                              className="admin-remove"
                              disabled={busyId === r.id}
                              onClick={() => decide(r.id, 'remove')}
                            >
                              ลบรีวิว
                            </button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {me?.keyHolder && (
              <section className="admin-logs-section" aria-label="ประวัติการเปิดดูตัวตน">
                <h2>ประวัติการเปิดดูตัวตน</h2>
                {logs.length === 0 ? (
                  <p className="course-note">ยังไม่มีประวัติการเปิดดูตัวตน</p>
                ) : (
                  <ul className="admin-logs">
                    {logs.map((item) => (
                      <li key={item.id} className="admin-log-item">
                        <div className="admin-log-top">
                          <strong>
                            {item.review.course.code
                              ? `${item.review.course.code} ${item.review.course.name}`
                              : item.review.course.name}
                          </strong>
                          <span>{formatDateTime(item.createdAt)}</span>
                        </div>
                        <p className="admin-log-reason">เหตุผล: {item.reason}</p>
                        <p className="admin-log-meta">
                          ผู้เปิดดู: <code>{item.actorOid}</code> · สถานะรีวิว: {item.review.status}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </main>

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

      <UnmaskSheet
        review={unmaskTarget}
        onClose={() => setUnmaskTarget(null)}
        onLogged={refreshLogs}
      />

      {signInOpen && (
        <SignInSheet
          text="ใช้บัญชี KMUTT ที่มีสิทธิ์ผู้ดูแลเพื่อเข้าสู่ระบบ"
          returnTo={location.pathname + location.search}
          onClose={() => setSignInOpen(false)}
        />
      )}
    </div>
  );
}
