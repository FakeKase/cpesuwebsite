import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { DeleteDialog, OwnActions } from '../components/OwnReview.jsx';
import ReportSheet from '../components/ReportSheet.jsx';
import { canWrite } from '../account.js';
import SignInSheet from '../components/SignInSheet.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { CAME_FROM_HERE, takeMessage } from '../history.js';
import backIcon from '../assets/icons/back.svg';
import backMutedIcon from '../assets/icons/back-muted.svg';
import searchIcon from '../assets/icons/search.svg';
import userIcon from '../assets/icons/user.svg';
import starFilledIcon from '../assets/icons/star-filled.svg';
import starEmptyIcon from '../assets/icons/star-empty.svg';
import starLgFilledIcon from '../assets/icons/star-lg-filled.svg';
import starLgEmptyIcon from '../assets/icons/star-lg-empty.svg';
import starSmIcon from '../assets/icons/star-sm.svg';
import rightIcon from '../assets/icons/right.svg';
import lockIcon from '../assets/icons/lock.svg';
import toastCheckIcon from '../assets/icons/toast-check.svg';
import warningIcon from '../assets/icons/warning.svg';
import moreIcon from '../assets/icons/more.svg';
import flagIcon from '../assets/icons/flag.svg';
import { useFadeOut } from '../motion.js';

// Course page (#9, CR-1, CR-2). Figma: M4, M5 (phone), D4, D5 (desktop).

const COMMENT_LIMIT = 180;

function extractPadletCode(padletCourse) {
  if (!padletCourse) return null;
  const match = padletCourse.trim().match(/^([A-Z]{2,4})\s*(\d{3,5})\b/i);
  return match ? `${match[1].toUpperCase()}${match[2]}` : null;
}

function formatTerm(term, academicYear) {
  if (term && academicYear) return `${term}/${academicYear}`;
  if (academicYear) return String(academicYear);
  return '';
}

function buildReviewItems(filteredReviews, reportedEntries, activeLecturerId) {
  const relevant = reportedEntries.filter(
    (entry) => activeLecturerId === null || entry.lecturerId === activeLecturerId,
  );
  const byBefore = new Map();
  const topItems = [];
  const endItems = [];

  for (const entry of relevant) {
    if (entry.top) {
      topItems.push({ kind: 'reported', id: entry.id });
    } else if (entry.beforeId) {
      const list = byBefore.get(entry.beforeId) ?? [];
      list.push(entry);
      byBefore.set(entry.beforeId, list);
    } else {
      endItems.push({ kind: 'reported', id: entry.id });
    }
  }

  const used = new Set();
  const collectBefore = (targetId) => {
    const result = [];
    for (const entry of byBefore.get(targetId) ?? []) {
      if (used.has(entry.id)) continue;
      used.add(entry.id);
      result.push(...collectBefore(entry.id));
      result.push({ kind: 'reported', id: entry.id });
    }
    return result;
  };

  const items = [...topItems];
  for (const r of filteredReviews) {
    items.push(...collectBefore(r.id));
    items.push({ kind: 'review', review: r });
  }
  for (const entry of relevant) {
    if (!entry.top && entry.beforeId && !used.has(entry.id)) {
      used.add(entry.id);
      items.push({ kind: 'reported', id: entry.id });
    }
  }
  items.push(...endItems);
  return items;
}

function Stars({ score, large = false }) {
  const filled = Math.round(score);
  const filledSrc = large ? starLgFilledIcon : starFilledIcon;
  const emptySrc = large ? starLgEmptyIcon : starEmptyIcon;
  const size = large ? '18.2' : '14';
  return (
    <span
      className={large ? 'stars stars-lg' : 'stars'}
      aria-label={`คะแนน ${large ? score.toFixed(1) : score} จาก 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <img key={n} src={n <= filled ? filledSrc : emptySrc} alt="" width={size} height={size} />
      ))}
    </span>
  );
}

export default function Course() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [status, setStatus] = useState('loading'); // 'loading' | 'ok' | 'not-found' | 'error'
  const [lecturerId, setLecturerId] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set());
  const [searchQuery, setSearchQuery] = useState('');
  // "Posted" toast from the write page (#15, M4c), shown once.
  const location = useLocation();
  const [toast, setToast] = useState(null); // { kind, text, link }
  const [shownToast, toastLeaving, toastRef] = useFadeOut(toast);
  const toastTimer = useRef();
  // Longer when there is a link to reach, and it waits while the link is
  // pointed at or focused.
  const hold = () => clearTimeout(toastTimer.current);
  function hideLater(ms) {
    hold();
    toastTimer.current = setTimeout(() => setToast(null), ms);
  }
  function show(next) {
    setToast(next);
    hideLater(next.link ? 8000 : 3500);
  }
  useEffect(() => {
    const message = location.state?.toast ?? takeMessage();
    if (!message) return;
    show({ kind: 'ok', ...message });
    if (location.state?.toast) navigate(location.pathname, { replace: true, state: null });
  }, [location, navigate]);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // Which of these reviews are the visitor's own (M4c), and any reviews
  // the visitor has an open report on (M12b/D12b).
  const [me, setMe] = useState(null);
  const [mine, setMine] = useState(() => new Set());
  const [confirm, setConfirm] = useState(null); // the review being deleted
  const [reportedEntries, setReportedEntries] = useState([]);
  const [menuFor, setMenuFor] = useState(null);
  const menuRef = useRef(null);
  const [reportTarget, setReportTarget] = useState(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setMine(new Set());
    setReportedEntries([]);
    setMenuFor(null);
    setReportTarget(null);
    const get = (url) =>
      fetch(url, { signal: controller.signal }).then((r) => (r.ok ? r.json() : null));
    get('/api/me')
      .then((account) => {
        if (account) setMe(account);
        if (!account?.signedIn) return null;
        return Promise.all([
          get('/api/reviews/mine'),
          get(`/api/reviews/reported?courseId=${encodeURIComponent(id)}`),
        ]);
      })
      .then((pair) => {
        if (!pair) return;
        const [mineData, reportedData] = pair;
        if (mineData) setMine(new Set(mineData.reviews.map((r) => r.id)));
        if (reportedData?.reports?.length) {
          setReportedEntries(
            reportedData.reports.map((rep) => ({
              id: rep.reviewId,
              lecturerId: rep.lecturerId ?? null,
              top: true,
            })),
          );
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!menuFor) return undefined;
    const onPointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuFor(null);
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuFor(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuFor]);

  async function refreshCourse() {
    const res = await fetch(`/api/courses/${encodeURIComponent(id)}`).catch(() => null);
    if (res?.ok) setData(await res.json());
  }

  async function deleted(ok) {
    if (!ok) return show({ kind: 'error', text: 'ลบไม่สำเร็จ ลองใหม่อีกครั้ง' });
    show({ kind: 'ok', text: 'ลบรีวิวแล้ว' });
    // The average and the counts come from the server.
    await refreshCourse();
  }

  async function startReport(review) {
    setMenuFor(null);
    let account = me;
    if (account === null) {
      account = await fetch('/api/me')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null);
      if (account) setMe(account);
    }
    if (account?.signedIn) {
      setReportTarget(review);
    } else if (account && !account.available) {
      show({ kind: 'error', text: 'ระบบเข้าสู่ระบบยังไม่พร้อมใช้งาน' });
    } else {
      setSignInOpen(true);
    }
  }

  async function handleReported(review, result) {
    setReportTarget(null);
    if (result?.hidden === false) {
      show({
        kind: 'ok',
        text: result.alreadyHandled
          ? 'คุณเคยรายงานรีวิวนี้ไปแล้ว ผู้ดูแลได้ตรวจสอบแล้ว'
          : 'ส่งรายงานให้ผู้ดูแลตรวจสอบแล้ว',
      });
      return;
    }
    const idx = filteredReviews.findIndex((r) => r.id === review.id);
    const beforeId =
      idx !== -1 && idx + 1 < filteredReviews.length ? filteredReviews[idx + 1].id : null;
    setReportedEntries((prev) =>
      prev.some((entry) => entry.id === review.id)
        ? prev
        : [
            ...prev,
            { id: review.id, lecturerId: review.lecturer?.id ?? null, beforeId, top: false },
          ],
    );
    show({ kind: 'ok', text: 'ขอบคุณ เราจะตรวจสอบรีวิวนี้' });
    await refreshCourse();
  }

  async function cancelReport(reviewId) {
    if (cancellingId === reviewId) return;
    setCancellingId(reviewId);
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/report`, {
        method: 'DELETE',
      }).catch(() => null);
      if (!res?.ok) {
        show({ kind: 'error', text: 'ยกเลิกรายงานไม่สำเร็จ ลองใหม่อีกครั้ง' });
        return;
      }
      setReportedEntries((prev) => prev.filter((entry) => entry.id !== reviewId));
      show({ kind: 'ok', text: 'ยกเลิกรายงานแล้ว' });
      await refreshCourse();
    } finally {
      setCancellingId(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setData(null);
    setLecturerId(null);
    setExpanded(new Set());

    fetch(`/api/courses/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((res) => {
        if (res.status === 400 || res.status === 404) {
          setStatus('not-found');
          return null;
        }
        if (!res.ok) throw new Error('failed');
        return res.json();
      })
      .then((json) => {
        if (!json) return;
        setData(json);
        setStatus('ok');
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setStatus('error');
      });

    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (status === 'ok' && data?.course) {
      const { code, name } = data.course;
      document.title = code ? `${code} ${name} · CPE Student Union` : `${name} · CPE Student Union`;
    } else {
      document.title = 'รีวิววิชา · CPE Student Union';
    }
    return () => {
      document.title = 'CPE Student Union';
    };
  }, [status, data]);

  function goBack() {
    // idx counts the pages visited on this site, so "back" never leaves it.
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/reviews');
    }
  }

  function handleSearch(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/reviews/all?q=${encodeURIComponent(q)}` : '/reviews/all');
  }

  function toggleExpanded(reviewId) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(reviewId)) {
        next.delete(reviewId);
      } else {
        next.add(reviewId);
      }
      return next;
    });
  }

  const course = data?.course;
  const lecturers = data?.lecturers ?? [];
  const reviews = data?.reviews ?? [];
  const similarCourses = data?.similarCourses ?? [];

  const reportedIds = new Set(reportedEntries.map((entry) => entry.id));
  const visibleReviews = reviews.filter((r) => !reportedIds.has(r.id));
  const filteredReviews =
    lecturerId === null
      ? visibleReviews
      : visibleReviews.filter((r) => r.lecturer?.id === lecturerId);
  const visibleReported = reportedEntries.filter(
    (entry) => lecturerId === null || entry.lecturerId === lecturerId,
  );
  const reviewItems = buildReviewItems(filteredReviews, reportedEntries, lecturerId);
  const showReviewSection = course ? course.reviewCount > 0 || visibleReported.length > 0 : false;
  // Write and report only once /api/me says it's open (#23), so a read-only
  // site never shows the buttons, not even for a moment.
  const writable = canWrite(me);

  return (
    <div className="page course-page">
      <SiteNav current="/reviews" />

      <main className="course-main">
        <div className="course-mobile-top">
          <button type="button" className="course-mobile-back" onClick={goBack} aria-label="กลับ">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </button>
          <form className="search course-search" onSubmit={handleSearch}>
            <span className="search-icon">
              <img src={searchIcon} alt="" width="15.0833" height="15.0833" />
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาวิชาอื่น"
              aria-label="ค้นหาวิชาอื่น"
            />
          </form>
        </div>

        {status === 'loading' && <p className="course-note">กำลังโหลด…</p>}

        {status === 'not-found' && (
          <div className="course-state">
            <h1>ไม่พบรายวิชานี้</h1>
            <p className="course-note">รหัสหรือลิงก์รายวิชาอาจไม่ถูกต้อง</p>
            <Link className="text-link" to="/reviews">
              กลับไปหน้ารีวิววิชา
            </Link>
          </div>
        )}

        {status === 'error' && (
          <p className="course-note">โหลดข้อมูลรายวิชาไม่สำเร็จ ลองรีเฟรชหน้านี้อีกครั้ง</p>
        )}

        {status === 'ok' && course && (
          <div className="course-columns">
            <div className="course-col-main">
              <button type="button" className="course-desktop-back" onClick={goBack}>
                <img src={backMutedIcon} alt="" width="12.25" height="10.75" />
                <span>ผลการค้นหา</span>
              </button>

              <header className="course-header">
                {course.code ? (
                  <>
                    <h1 className="course-code">{course.code}</h1>
                    <p className="course-name">{course.name}</p>
                  </>
                ) : (
                  <h1 className="course-code course-code-only">{course.name}</h1>
                )}

                <p className="course-meta">
                  {course.category} · หลักสูตร {course.curriculumYear}
                  {course.reviewCount === 0 ? ' · ยังไม่มีรีวิว' : ''}
                </p>

                {course.averageRating !== null && (
                  <div className="course-rating">
                    <span className="course-score">{course.averageRating.toFixed(1)}</span>
                    <Stars score={course.averageRating} large />
                    <span className="course-rating-count">
                      {course.ratedCount === course.reviewCount
                        ? `จาก ${course.reviewCount} รีวิว`
                        : `จาก ${course.ratedCount} คะแนน · ทั้งหมด ${course.reviewCount} รีวิว`}
                    </span>
                  </div>
                )}
              </header>

              {showReviewSection ? (
                <>
                  {lecturers.length > 0 && (
                    <div
                      className="chips course-lecturers"
                      role="group"
                      aria-label="กรองตามอาจารย์ผู้สอน"
                    >
                      <button
                        type="button"
                        className="chip"
                        aria-pressed={lecturerId === null}
                        onClick={() => setLecturerId(null)}
                      >
                        ทั้งหมด
                      </button>
                      {lecturers.map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          className="chip"
                          aria-pressed={lecturerId === l.id}
                          onClick={() => setLecturerId(l.id)}
                        >
                          {l.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <section className="course-reviews" aria-label="รีวิวรายวิชา">
                    {filteredReviews.length > 0 && (
                      <p className="course-reviews-count">{filteredReviews.length} รีวิว · ล่าสุดก่อน</p>
                    )}

                    <ul className="review-list">
                      {reviewItems.map((item) => {
                        if (item.kind === 'reported') {
                          return (
                            <li key={`reported-${item.id}`} className="review-item">
                              <div className="reported-card">
                                <p className="reported-head">
                                  <img src={flagIcon} alt="" width="18" height="18" />
                                  <span>คุณรายงานรีวิวนี้แล้ว</span>
                                </p>
                                <p className="reported-text">รีวิวถูกซ่อนจากผู้อื่นระหว่างรอการตรวจสอบ</p>
                                <button
                                  type="button"
                                  className="reported-undo"
                                  disabled={cancellingId === item.id}
                                  onClick={() => cancelReport(item.id)}
                                >
                                  {cancellingId === item.id ? 'กำลังยกเลิก…' : 'ยกเลิกรายงาน'}
                                </button>
                              </div>
                            </li>
                          );
                        }

                        const r = item.review;
                        const isLong = r.comment.length > COMMENT_LIMIT;
                        const isExpanded = expanded.has(r.id);
                        const metaText = [r.lecturer?.name, formatTerm(r.term, r.academicYear)]
                          .filter(Boolean)
                          .join(' · ');
                        const oldCode =
                          r.source === 'PADLET' ? extractPadletCode(r.padletCourse) : null;

                        return (
                          <li key={r.id} className="review-item">
                            <span className="review-avatar" aria-hidden="true">
                              <img src={userIcon} alt="" width="12.4167" height="13.0833" />
                            </span>
                            <div className="review-body">
                              <div className="review-head">
                                <div className="review-meta">
                                  {r.rating !== null && <Stars score={r.rating} />}
                                  {metaText && <span className="review-meta-text">{metaText}</span>}
                                  {r.source === 'PADLET' && (
                                    <span className="padlet-tag">
                                      {r.postedYear ? `จาก Padlet · ${r.postedYear}` : 'จาก Padlet'}
                                    </span>
                                  )}
                                  {oldCode && oldCode !== course.code && (
                                    <span className="padlet-tag">เดิม {oldCode}</span>
                                  )}
                                </div>

                                {writable && !mine.has(r.id) && (
                                  <div
                                    className="review-more-wrap"
                                    ref={menuFor === r.id ? menuRef : null}
                                  >
                                    <button
                                      type="button"
                                      className="review-more"
                                      aria-label="ตัวเลือกเพิ่มเติม"
                                      aria-expanded={menuFor === r.id}
                                      aria-haspopup="menu"
                                      onClick={() =>
                                        setMenuFor((cur) => (cur === r.id ? null : r.id))
                                      }
                                    >
                                      <img src={moreIcon} alt="" width="20" height="20" />
                                    </button>
                                    {menuFor === r.id && (
                                      <div className="review-menu" role="menu">
                                        <button
                                          type="button"
                                          role="menuitem"
                                          onClick={() => startReport(r)}
                                        >
                                          <img src={flagIcon} alt="" width="18" height="18" />
                                          รายงานรีวิวนี้
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              {mine.has(r.id) && <span className="own-tag">รีวิวของคุณ</span>}

                              <p className="review-comment">
                                {isLong && !isExpanded ? (
                                  <>
                                    {r.comment.slice(0, COMMENT_LIMIT).trimEnd()}…{' '}
                                    <button
                                      type="button"
                                      className="read-more"
                                      onClick={() => toggleExpanded(r.id)}
                                    >
                                      อ่านเพิ่มเติม
                                    </button>
                                  </>
                                ) : isLong ? (
                                  <>
                                    <span className="review-comment-full">{r.comment}</span>{' '}
                                    <button
                                      type="button"
                                      className="read-more"
                                      onClick={() => toggleExpanded(r.id)}
                                    >
                                      ย่อลง
                                    </button>
                                  </>
                                ) : (
                                  <span className="review-comment-full">{r.comment}</span>
                                )}
                              </p>

                              {mine.has(r.id) && (
                                <OwnActions
                                  review={{ ...r, status: 'VISIBLE' }}
                                  onDelete={setConfirm}
                                  canEdit={writable}
                                />
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                </>
              ) : (
                <section className="course-invite">
                  <h2>ยังไม่มีใครรีวิววิชานี้</h2>
                  {writable && (
                    <>
                      <p>เคยเรียนแล้ว? เขียนสั้น ๆ 2–3 บรรทัด ก็ช่วยรุ่นน้องได้</p>
                      <Link
                        className="course-cta course-cta-empty"
                        to={`/courses/${course.id}/review`}
                        state={CAME_FROM_HERE}
                      >
                        เขียนรีวิวแรก
                      </Link>
                    </>
                  )}
                </section>
              )}
            </div>

            {(showReviewSection ? writable : similarCourses.length > 0) && (
              <aside className="course-col-side">
                {showReviewSection ? (
                  <div className="course-side-card">
                    <p className="course-side-title">เคยเรียนวิชานี้?</p>
                    <Link
                      className="course-cta"
                      to={`/courses/${course.id}/review`}
                      state={CAME_FROM_HERE}
                    >
                      เขียนรีวิว
                    </Link>
                    <p className="course-anon">
                      <img src={lockIcon} alt="" width="11.0833" height="12.25" />
                      <span>ไม่แสดงชื่อผู้เขียน</span>
                    </p>
                  </div>
                ) : (
                  <div className="course-similar">
                    <p className="course-similar-title">วิชาใกล้เคียงที่มีรีวิวแล้ว</p>
                    <ul className="course-similar-list">
                      {similarCourses.map((item) => (
                        <li key={item.id}>
                          <Link className="course-row" to={`/courses/${item.id}`}>
                            <span className="course-row-text">
                              <span className="course-row-title">
                                {item.code ? (
                                  <>
                                    <strong>{item.code}</strong> {item.name}
                                  </>
                                ) : (
                                  item.name
                                )}
                              </span>
                              <span className="course-row-meta">
                                {item.averageRating !== null && (
                                  <img src={starSmIcon} alt="" width="12" height="12" />
                                )}
                                <span>
                                  {item.averageRating !== null
                                    ? `${item.averageRating.toFixed(1)} · `
                                    : ''}
                                  {item.reviewCount} รีวิว · {item.category} · หลักสูตร{' '}
                                  {item.curriculumYear}
                                </span>
                              </span>
                            </span>
                            <span className="course-row-chevron" aria-hidden="true">
                              <img src={rightIcon} alt="" width="6.25" height="10.75" />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </main>

      {status === 'ok' && course && showReviewSection && writable && (
        <div className="course-fixed-bar">
          <Link className="course-cta" to={`/courses/${course.id}/review`} state={CAME_FROM_HERE}>
            เขียนรีวิว
          </Link>
        </div>
      )}

      <div className="toast-area course-toast" role="status" aria-live="polite">
        {shownToast && (
          <p ref={toastRef} className={`toast ${shownToast.kind}${toastLeaving ? ' leaving' : ''}`}>
            <img
              src={shownToast.kind === 'ok' ? toastCheckIcon : warningIcon}
              alt=""
              width="20"
              height="20"
            />
            {shownToast.text}
            {shownToast.link && (
              <Link
                className="toast-link"
                to="/my-reviews"
                onPointerEnter={hold}
                onFocus={hold}
                onPointerLeave={() => hideLater(3500)}
                onBlur={() => hideLater(3500)}
              >
                ดูรีวิวของฉัน
              </Link>
            )}
          </p>
        )}
      </div>

      <DeleteDialog review={confirm} onClose={() => setConfirm(null)} onDone={deleted} />
      <ReportSheet
        review={reportTarget}
        onClose={() => setReportTarget(null)}
        onReported={handleReported}
      />
      {signInOpen && (
        <SignInSheet
          text="กรุณาเข้าสู่ระบบด้วยบัญชี KMUTT ก่อนรายงานรีวิว"
          returnTo={location.pathname + location.search}
          onClose={() => setSignInOpen(false)}
        />
      )}
    </div>
  );
}
