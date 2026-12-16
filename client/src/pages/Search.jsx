import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import backIcon from '../assets/icons/back.svg';
import downIcon from '../assets/icons/down.svg';
import rightIcon from '../assets/icons/right.svg';
import searchIcon from '../assets/icons/search.svg';
import starSmIcon from '../assets/icons/star-sm.svg';
import Footer from '../components/Footer.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { curriculumTag, filterCourses, studyYear } from '../../../shared/course-search.js';

// Search results (M3, M3b, D3). The words and filters live in the address, so
// "back" from a course shows the same results. #21 adds the home screen that
// shows when there is nothing to search for.

// The last list fetched, so going back draws at once and keeps the scroll spot.
let cache = null;

const unique = (values) => [...new Set(values)];
const termOrder = (t) => { const [term, year] = t.split('/').map(Number); return year * 10 + term; };

function Chip({ label, value, options, onChange }) {
  return (
    <span className={`filter${value ? ' filter-on' : ''}`}>
      <select aria-label={label} value={value} disabled={options.length === 0 && !value}
        onChange={(e) => onChange(e.target.value)}>
        <option value="">{label}</option>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
      <img src={downIcon} alt="" width="12" height="12" />
    </span>
  );
}

export default function Search() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [courses, setCourses] = useState(cache);
  const [failed, setFailed] = useState(false);
  const input = useRef(null);
  const filters = Object.fromEntries(
    ['q', 'category', 'year', 'lecturer', 'term', 'rating'].map((k) => [k, params.get(k) ?? '']),
  );

  useEffect(() => {
    document.title = 'ค้นหาวิชา · CPE Student Union';
    fetch('/api/courses/all')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { cache = d.courses; setCourses(cache); })
      .catch(() => setFailed(true));
    return () => { document.title = 'CPE Student Union'; };
  }, []);

  // The box is not controlled, so typing in the middle keeps the cursor there.
  useEffect(() => {
    if (input.current.value !== filters.q) input.current.value = filters.q;
  }, [filters.q]);

  // Replace, not push: a history entry per letter would trap "back".
  const set = (name, value) => setParams((old) => {
    const next = new URLSearchParams(old);
    if (value) next.set(name, value); else next.delete(name);
    return next;
  }, { replace: true });

  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/');
  }

  const all = courses ?? [];
  const found = filterCourses(all, filters);
  const chips = [
    ['category', 'หมวด', unique(all.map((c) => c.category)).sort().map((v) => [v, v])],
    ['year', 'ชั้นปี', unique(all.map(studyYear).filter(Boolean)).sort().map((v) => [String(v), `ปี ${v}`])],
    ['lecturer', 'อาจารย์', unique(all.flatMap((c) => c.lecturers)).sort((a, b) => a.localeCompare(b, 'th')).map((v) => [v, v])],
    ['term', 'เทอม', unique(all.flatMap((c) => c.terms)).sort((a, b) => termOrder(b) - termOrder(a)).map((v) => [v, v])],
    ['rating', 'คะแนน', ['4', '3', '2'].map((v) => [v, `★ ${v} ขึ้นไป`])],
  ];

  return (
    <div className="search-page">
      <SiteNav current="/reviews" />
      <main className="results">
        <div className="results-bar">
          <button type="button" className="back" aria-label="ย้อนกลับ" onClick={goBack}>
            <img src={backIcon} alt="" width="16" height="16" />
          </button>
          <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); input.current.blur(); }}>
            <span className="search-icon"><img src={searchIcon} alt="" width="15.0833" height="15.0833" /></span>
            <input ref={input} type="search" defaultValue={filters.q} onChange={(e) => set('q', e.target.value)}
              placeholder="ค้นหารหัสหรือชื่อวิชา" aria-label="ค้นหาวิชา" />
          </form>
        </div>
        <h1 className="visually-hidden">ค้นหาวิชา</h1>
        <div className="filters">
          {chips.map(([name, label, options]) => (
            <Chip key={name} label={label} value={filters[name]} options={options} onChange={(v) => set(name, v)} />
          ))}
        </div>

        {!courses && <p className="hint" role="status">{failed ? 'โหลดรายวิชาไม่สำเร็จ ลองรีเฟรชหน้านี้' : 'กำลังโหลด…'}</p>}
        {courses && found.length > 0 && (
          <>
            <p className="results-count" role="status">พบ {found.length} วิชา</p>
            <ul className="course-similar-list">
              {found.map((c) => {
                const tag = curriculumTag(c, courses);
                return (
                  <li key={c.id}>
                    <Link className="course-row" to={`/courses/${c.id}`}>
                      <span className="course-row-text">
                        <span className="course-row-title"><strong>{c.code}</strong> {c.name}</span>
                        <span className="course-row-meta">
                          {c.averageRating !== null && <img src={starSmIcon} alt="" width="12" height="12" />}
                          <span>
                            {c.averageRating !== null && `${c.averageRating.toFixed(1)} · `}
                            {c.reviewCount > 0 ? `${c.reviewCount} รีวิว` : 'ยังไม่มีรีวิว'} · {c.category}
                          </span>
                          {tag && <span className="course-tag">{tag}</span>}
                        </span>
                      </span>
                      <img src={rightIcon} alt="" width="6.25" height="10.75" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        {courses && found.length === 0 && (
          <div className="no-results" role="status">
            <h2>{filters.q.trim() ? `ไม่พบวิชา “${filters.q.trim()}”` : 'ไม่พบวิชาที่ตรงกับตัวกรอง'}</h2>
            <p>{filters.q.trim()
              ? 'ลองพิมพ์รหัสวิชาให้ครบ หรือค้นด้วยชื่อวิชาภาษาอังกฤษ'
              : 'ลองเอาตัวกรองออกบางอัน'}</p>
            <button type="button" onClick={() => setParams({}, { replace: true })}>ดูวิชาทั้งหมด →</button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
