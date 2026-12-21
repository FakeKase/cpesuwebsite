import { useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import backIcon from '../assets/icons/back.svg';
import downIcon from '../assets/icons/down.svg';
import rightIcon from '../assets/icons/right.svg';
import searchIcon from '../assets/icons/search.svg';
import starSmIcon from '../assets/icons/star-sm.svg';
import { browserStorage } from '../browser-storage.js';
import Footer from '../components/Footer.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { useCourses } from '../use-courses.js';
import {
  curriculumTag,
  filterCourses,
  groupByCategory,
  studyYear,
} from '../../../shared/course-search.js';
import { saveSearch } from '../../../shared/recent-searches.js';

// Search results (M3, M3b, D3), and all courses grouped by category when nothing
// is typed (M9, D9). The words and filters live in the address, so "back" from a
// course shows the same results.

const unique = (values) => [...new Set(values)];
const termOrder = (t) => {
  const [term, year] = t.split('/').map(Number);
  return year * 10 + term;
};

function Chip({ label, value, options, onChange }) {
  return (
    <span className={`filter${value ? ' filter-on' : ''}`}>
      <select
        aria-label={label}
        value={value}
        disabled={options.length === 0 && !value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{label}</option>
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
      <img src={downIcon} alt="" width="12" height="12" />
    </span>
  );
}

function CourseList({ courses, all, withCategory, onOpen }) {
  return (
    <ul className="course-similar-list">
      {courses.map((c) => {
        const tag = curriculumTag(c, all);
        return (
          <li key={c.id}>
            <Link className="course-row" to={`/courses/${c.id}`} onClick={onOpen}>
              <span className="course-row-text">
                <span className="course-row-title">
                  <strong>{c.code}</strong> {c.name}
                </span>
                <span className="course-row-meta">
                  {c.averageRating !== null && (
                    <img src={starSmIcon} alt="" width="12" height="12" />
                  )}
                  <span>
                    {c.averageRating !== null && `${c.averageRating.toFixed(1)} · `}
                    {c.reviewCount > 0 ? `${c.reviewCount} รีวิว` : 'ยังไม่มีรีวิว'}
                    {withCategory && ` · ${c.category}`}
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
  );
}

export default function Search() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { courses, failed } = useCourses();
  const input = useRef(null);
  const filters = Object.fromEntries(
    ['q', 'category', 'year', 'lecturer', 'term', 'rating'].map((k) => [k, params.get(k) ?? '']),
  );

  useEffect(() => {
    document.title = 'ค้นหาวิชา · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  // The box is not controlled, so typing in the middle keeps the cursor there.
  useEffect(() => {
    if (input.current.value !== filters.q) input.current.value = filters.q;
  }, [filters.q]);

  // Replace, not push: a history entry per letter would trap "back".
  const set = (name, value) =>
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );

  function goBack() {
    if (window.history.state?.idx > 0) navigate(-1);
    else navigate('/reviews');
  }

  const all = courses ?? [];
  const grouped = !filters.q.trim();
  const found = filterCourses(all, filters);
  const chips = [
    [
      'category',
      'หมวด',
      unique(all.map((c) => c.category))
        .sort()
        .map((v) => [v, v]),
    ],
    [
      'year',
      'ชั้นปี',
      unique(all.map(studyYear).filter(Boolean))
        .sort()
        .map((v) => [String(v), `ปี ${v}`]),
    ],
    [
      'lecturer',
      'อาจารย์',
      unique(all.flatMap((c) => c.lecturers))
        .sort((a, b) => a.localeCompare(b, 'th'))
        .map((v) => [v, v]),
    ],
    [
      'term',
      'เทอม',
      unique(all.flatMap((c) => c.terms))
        .sort((a, b) => termOrder(b) - termOrder(a))
        .map((v) => [v, v]),
    ],
    ['rating', 'คะแนน', ['4', '3', '2'].map((v) => [v, `★ ${v} ขึ้นไป`])],
  ];

  return (
    <div className="search-page">
      <SiteNav current="/reviews" />
      <main className="results">
        <div className={`results-bar${grouped ? ' results-bar-all' : ''}`}>
          <button type="button" className="back" aria-label="ย้อนกลับ" onClick={goBack}>
            <img src={backIcon} alt="" width="16" height="16" />
          </button>
          <h1 className={grouped ? 'results-title' : 'visually-hidden'}>
            {grouped ? 'วิชาทั้งหมด' : 'ค้นหาวิชา'}
          </h1>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              // Only searches that find a course are worth offering again.
              const words = input.current.value;
              if (filterCourses(all, { q: words }).length) saveSearch(browserStorage(), words);
              input.current.blur();
            }}
          >
            <span className="search-icon">
              <img src={searchIcon} alt="" width="15.0833" height="15.0833" />
            </span>
            <input
              ref={input}
              type="search"
              defaultValue={filters.q}
              onChange={(e) => set('q', e.target.value)}
              placeholder="ค้นหารหัสหรือชื่อวิชา"
              aria-label="ค้นหาวิชา"
            />
          </form>
        </div>
        <div className="filters">
          {chips.map(([name, label, options]) => (
            <Chip
              key={name}
              label={label}
              value={filters[name]}
              options={options}
              onChange={(v) => set(name, v)}
            />
          ))}
        </div>

        {!courses && (
          <p className="hint" role="status">
            {failed ? 'โหลดรายวิชาไม่สำเร็จ ลองรีเฟรชหน้านี้' : 'กำลังโหลด…'}
          </p>
        )}
        {courses &&
          found.length > 0 &&
          (grouped ? (
            <>
              <p className="results-count results-total" role="status">
                ทั้งหมด {found.length} วิชา
              </p>
              {groupByCategory(found).map(([category, list]) => (
                <section key={category} className="group">
                  <h2>
                    {category} <span>{list.length} วิชา</span>
                  </h2>
                  <CourseList courses={list} all={courses} />
                </section>
              ))}
            </>
          ) : (
            <>
              <p className="results-count" role="status">
                พบ {found.length} วิชา
              </p>
              <CourseList
                courses={found}
                all={courses}
                withCategory
                onOpen={() => saveSearch(browserStorage(), filters.q)}
              />
            </>
          ))}
        {courses && found.length === 0 && (
          <div className="no-results" role="status">
            <h2>{filters.q.trim() ? `ไม่พบวิชา “${filters.q.trim()}”` : 'ไม่พบวิชาที่ตรงกับตัวกรอง'}</h2>
            <p>
              {filters.q.trim()
                ? 'ลองพิมพ์รหัสวิชาให้ครบ หรือค้นด้วยชื่อวิชาภาษาอังกฤษ'
                : 'ลองเอาตัวกรองออกบางอัน'}
            </p>
            <button type="button" onClick={() => setParams({}, { replace: true })}>
              ดูวิชาทั้งหมด →
            </button>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
