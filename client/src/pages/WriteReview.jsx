import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import SiteNav from '../components/SiteNav.jsx';
import SignInSheet from '../components/SignInSheet.jsx';
import { StarInput } from '../components/Stars.jsx';
import { leaveMessage } from '../history.js';
import backIcon from '../assets/icons/back.svg';
import downIcon from '../assets/icons/down.svg';
import lockIcon from '../assets/icons/lock-privacy.svg';
import searchIcon from '../assets/icons/search.svg';
import {
  MAX_COMMENT,
  cleanComment,
  currentTerm,
  termOptions,
} from '../../../shared/review-rules.js';

// Write a review (#15, CR-5, CR-6). Figma: M6 (phone), D6 (desktop).
//   /courses/<id>/review    a new review for that course (the course page's buttons)
//   /reviews/write          pick the course first (from My reviews)
//   /my-reviews/<id>/edit   edit one of your reviews

const COUNTER_FROM = 4500;
const TEXT = {
  ratingEmpty: 'กรุณาให้คะแนนวิชานี้',
  commentEmpty: 'กรุณาเขียนรีวิว',
  commentLong: 'รีวิวยาวเกินไป กรุณาย่อให้ไม่เกิน 5,000 ตัวอักษร',
};
const SERVER = {
  'bad rating': ['rating', TEXT.ratingEmpty],
  'empty comment': ['comment', TEXT.commentEmpty],
  'comment too long': ['comment', TEXT.commentLong],
};
const ERRORS = {
  'too many reviews': 'คุณโพสต์รีวิวบ่อยเกินไป กรุณาลองใหม่ภายหลัง',
  'reviews not set up': 'ระบบเขียนรีวิวยังไม่เปิด',
  'read only': 'ระบบเขียนรีวิวปิดชั่วคราว',
  removed: 'รีวิวนี้ถูกผู้ดูแลลบแล้ว จึงแก้ไขไม่ได้',
  'bad term': 'กรุณาเลือกเทอมที่เรียน',
  'bad lecturer': 'กรุณาเลือกอาจารย์ใหม่',
  'bad course': 'ไม่พบวิชานี้',
};
const FALLBACK = 'บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง';

function check(field, value) {
  if (field === 'rating' && !value) return TEXT.ratingEmpty;
  if (field === 'comment') {
    const v = cleanComment(value);
    if (!v) return TEXT.commentEmpty;
    if (v.length > MAX_COMMENT) return TEXT.commentLong;
  }
  return null;
}

// Course search, shown when no course was given.
function CoursePicker() {
  const [q, setQ] = useState('');
  const [courses, setCourses] = useState(null);
  useEffect(() => {
    const words = q.trim();
    if (!words) {
      setCourses(null);
      return undefined;
    }
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/courses?q=${encodeURIComponent(words)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((d) => setCourses(d.courses))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  return (
    <div className="course-picker">
      <label className="search">
        <span className="search-icon">
          <img src={searchIcon} alt="" width="15.0833" height="15.0833" />
        </span>
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
          placeholder="ค้นหารหัสหรือชื่อวิชา"
          aria-label="ค้นหาวิชาที่จะรีวิว"
        />
      </label>
      {courses && courses.length === 0 && <p className="hint">ไม่พบวิชาที่ตรงกับ “{q.trim()}”</p>}
      {courses && courses.length > 0 && (
        <ul className="course-results">
          {courses.map((c) => (
            <li key={c.id}>
              <Link to={`/courses/${c.id}/review`}>
                <strong>{c.code}</strong> {c.name} <span>หลักสูตร {c.curriculumYear}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// mode: 'new' (on /courses/:id/review or /reviews/write) or 'edit'.
export default function WriteReview({ mode = 'new' }) {
  const { id } = useParams();
  const editId = mode === 'edit' ? id : undefined;
  const courseParam = mode === 'new' ? id : undefined;
  const navigate = useNavigate();
  const { pathname, search, state: cameFrom } = useLocation();

  const [me, setMe] = useState(null);
  const [course, setCourse] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [lecturerId, setLecturerId] = useState('');
  const terms = termOptions();
  const now = currentTerm();
  const [semester, setSemester] = useState(`${now.term}/${now.academicYear}`);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [sheet, setSheet] = useState(false);
  const commentRef = useRef();
  const ratingRef = useRef();

  useEffect(() => {
    document.title = `${editId ? 'แก้ไขรีวิว' : 'เขียนรีวิว'} · CPE Student Union`;
    fetch('/api/me')
      .then((r) => r.json())
      .then(setMe)
      .catch(() => setMe({ available: false }));
    return () => {
      document.title = 'CPE Student Union';
    };
  }, [editId]);

  // Load the course, or the review being edited and its course.
  useEffect(() => {
    if (!me?.signedIn) return;
    setLoadError('');
    (async () => {
      let courseId = courseParam;
      if (editId) {
        const r = await fetch(`/api/reviews/mine/${editId}`);
        if (!r.ok) throw new Error('missing review');
        const { review } = await r.json();
        courseId = review.course.id;
        setLecturerId(review.lecturer ? String(review.lecturer.id) : '');
        setSemester(`${review.term}/${review.academicYear}`);
        setRating(review.rating);
        setComment(review.comment);
      }
      if (!courseId) return;
      // The course page's route, which also lists the course's lecturers.
      const r = await fetch(`/api/courses/${encodeURIComponent(courseId)}`);
      if (!r.ok) throw new Error('missing course');
      const data = await r.json();
      setCourse({ ...data.course, lecturers: data.courseLecturers });
    })().catch((err) => setLoadError(err.message === 'missing review' ? 'ไม่พบรีวิวนี้' : 'ไม่พบวิชานี้'));
  }, [me, editId, courseParam]);

  const length = cleanComment(comment).length;
  const showCounter = length >= COUNTER_FROM;

  async function save(e) {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    const found = { rating: check('rating', rating), comment: check('comment', comment) };
    setErrors(found);
    if (found.rating) {
      ratingRef.current.querySelector('input').focus();
      return;
    }
    if (found.comment) {
      commentRef.current.focus();
      return;
    }

    const [term, academicYear] = semester.split('/').map(Number);
    const body = {
      courseId: course.id,
      lecturerId: lecturerId ? Number(lecturerId) : null,
      term,
      academicYear,
      rating,
      comment,
    };
    setSaving(true);
    try {
      const res = await fetch(editId ? `/api/reviews/${editId}` : '/api/reviews', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setSheet(true);
        return;
      }
      if (!res.ok) throw new Error(data.error);
      // A new review shows on its course page at once (CR-9, M4c).
      const message = editId ? { text: 'บันทึกการแก้ไขแล้ว' } : { text: 'โพสต์รีวิวของคุณแล้ว', link: true };
      if (cameFrom?.back) {
        leaveMessage(message);
        navigate(-1);
      } else {
        navigate(editId ? '/my-reviews' : `/courses/${course.id}`, {
          replace: true,
          state: { toast: message },
        });
      }
    } catch (err) {
      const onField = SERVER[err.message];
      if (onField) setErrors((prev) => ({ ...prev, [onField[0]]: onField[1] }));
      else setFormError(ERRORS[err.message] ?? FALLBACK);
    } finally {
      setSaving(false);
    }
  }

  const title = editId ? 'แก้ไขรีวิว' : 'เขียนรีวิว';
  const backTo = editId ? '/my-reviews' : courseParam ? `/courses/${courseParam}` : '/reviews';

  // Back to the page that linked here. Opened some other way, this page is
  // swapped for the one above it.
  function goBack(e) {
    e.preventDefault();
    if (cameFrom?.back) navigate(-1);
    else navigate(backTo, { replace: true });
  }

  let body;
  if (!me) {
    body = <p className="hint">กำลังโหลด…</p>;
  } else if (!me.available) {
    body = <p className="lead">ระบบเขียนรีวิวยังไม่เปิด</p>;
  } else if (me.readOnly) {
    body = <p className="lead">ระบบเขียนรีวิวปิดชั่วคราว</p>;
  } else if (!me.signedIn) {
    body = (
      <div className="sent">
        <h2>เข้าสู่ระบบเพื่อเขียนรีวิว</h2>
        <p>ใช้บัญชี KMUTT ของคุณ คนอ่านจะไม่เห็นชื่อคุณ</p>
        <button type="button" className="button" onClick={() => setSheet(true)}>
          เข้าสู่ระบบ
        </button>
      </div>
    );
  } else if (loadError) {
    body = (
      <p className="form-error" role="alert">
        {loadError}
      </p>
    );
  } else if (!editId && !courseParam) {
    body = <CoursePicker />;
  } else if (!course) {
    body = <p className="hint">กำลังโหลด…</p>;
  } else {
    body = (
      <form className="review-form" onSubmit={save} noValidate>
        <p className="review-course">
          <strong>{course.code}</strong> {course.name}
        </p>

        <div className="field-row">
          <div className="field">
            <label htmlFor="w-lecturer">
              อาจารย์ <span className="optional">(ไม่บังคับ)</span>
            </label>
            <div className="select">
              <select
                id="w-lecturer"
                value={lecturerId}
                onChange={(e) => setLecturerId(e.target.value)}
                data-empty={lecturerId === '' || undefined}
                aria-describedby={course.lecturers.length ? undefined : 'w-lecturer-hint'}
              >
                <option value="">{course.lecturers.length ? 'เลือกอาจารย์' : 'ไม่ระบุ'}</option>
                {course.lecturers.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              <img src={downIcon} alt="" width="18" height="18" />
            </div>
            {!course.lecturers.length && (
              <p id="w-lecturer-hint" className="hint">
                ยังไม่มีรายชื่ออาจารย์ของวิชานี้
              </p>
            )}
          </div>
          <div className="field">
            <label htmlFor="w-term">เทอมที่เรียน</label>
            <div className="select">
              <select id="w-term" value={semester} onChange={(e) => setSemester(e.target.value)}>
                {terms.map((t) => (
                  <option key={t.label} value={t.label}>
                    {t.label}
                  </option>
                ))}
              </select>
              <img src={downIcon} alt="" width="18" height="18" />
            </div>
          </div>
        </div>

        <div className="field" ref={ratingRef}>
          <span className="label" id="w-rating-label">
            วิชานี้ดีแค่ไหน?
          </span>
          <StarInput
            value={rating}
            invalid={Boolean(errors.rating)}
            describedBy={errors.rating ? 'w-rating-msg' : undefined}
            onChange={(n) => {
              setRating(n);
              setErrors((p) => ({ ...p, rating: null }));
            }}
          />
          {errors.rating && (
            <p id="w-rating-msg" className="field-error">
              {errors.rating}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="w-comment">รีวิว</label>
          {/* CR-6: grey prompts in one text box. No maxLength, so a paste isn't cut. */}
          <textarea
            ref={commentRef}
            id="w-comment"
            value={comment}
            placeholder={'งานเยอะไหม?\nข้อสอบเป็นแบบไหน?\nมีโปรเจกต์หรือเปล่า?\nอยากแนะนำอะไรรุ่นน้อง?'}
            aria-invalid={errors.comment ? true : undefined}
            aria-describedby={
              [errors.comment && 'w-comment-msg', showCounter && 'w-comment-count']
                .filter(Boolean)
                .join(' ') || undefined
            }
            onChange={(e) => {
              setComment(e.target.value);
              if (errors.comment)
                setErrors((p) => ({ ...p, comment: check('comment', e.target.value) }));
            }}
            onBlur={() =>
              comment && setErrors((p) => ({ ...p, comment: check('comment', comment) }))
            }
          />
          {errors.comment && (
            <p id="w-comment-msg" className="field-error">
              {errors.comment}
            </p>
          )}
          {showCounter && (
            <p id="w-comment-count" className={`counter${length > MAX_COMMENT ? ' over' : ''}`}>
              {length.toLocaleString('en-US')} / {MAX_COMMENT.toLocaleString('en-US')}
            </p>
          )}
        </div>

        <div className="privacy-note">
          <img src={lockIcon} alt="" width="18" height="18" />
          <div>
            <strong>คนอ่านจะไม่เห็นชื่อคุณ</strong>
            <span>ผู้ดูแล 2 คนเปิดดูได้เมื่อมีเหตุจำเป็นเท่านั้น และมีบันทึกทุกครั้ง</span>
          </div>
        </div>

        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}

        <div className="fixed-button">
          <button type="submit" className="button" disabled={saving}>
            {saving ? 'กำลังบันทึก…' : editId ? 'บันทึกการแก้ไข' : 'โพสต์รีวิว'}
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className="page form-page">
      <SiteNav current="/reviews" />
      <main className="write">
        {/* Desktop only (D6): back to the course, or to My reviews. */}
        {(course || editId) && (
          <Link className="desk-back" to={backTo} onClick={goBack}>
            <img src={backIcon} alt="" width="12" height="10.5" />
            {editId ? 'ย้อนกลับ' : course.code}
          </Link>
        )}
        <div className="page-top">
          <Link className="back" to={backTo} aria-label="ย้อนกลับ" onClick={goBack}>
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>{title}</h1>
        </div>
        {body}
      </main>
      {sheet && <SignInSheet returnTo={pathname + search} onClose={() => setSheet(false)} />}
    </div>
  );
}
