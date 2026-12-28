import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import searchIcon from '../assets/icons/search.svg';
import { browserStorage } from '../browser-storage.js';
import { useCourses } from '../use-courses.js';
import { curriculumTag, filterCourses, splitMatch } from '../../../shared/course-search.js';
import { saveSearch } from '../../../shared/recent-searches.js';

const SHOWN = 4; // the phone keyboard covers half the screen
const EXAMPLES = ['CPE101', 'Deep Learning', 'CPE241', 'Data Mining', 'Computer Architectures'];

// Types each example into the placeholder, erases it, then moves to the next.
// Only runs while the box is empty, and stays still when motion is reduced.
function useTypewriter(words, running) {
  const [text, setText] = useState(words[0]);
  // Where the typing is, kept across pauses so it picks up where it stopped.
  const at = useRef({ word: 0, len: words[0].length, erasing: true });
  useEffect(() => {
    if (!running || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pos = at.current;
    let timer;
    function tick() {
      const full = words[pos.word];
      pos.len += pos.erasing ? -1 : 1;
      setText(full.slice(0, pos.len));
      let wait = pos.erasing ? 40 : 90;
      if (!pos.erasing && pos.len === full.length) {
        pos.erasing = true;
        wait = 1500;
      } else if (pos.erasing && pos.len === 0) {
        pos.erasing = false;
        pos.word = (pos.word + 1) % words.length;
        wait = 400;
      }
      timer = setTimeout(tick, wait);
    }
    timer = setTimeout(tick, 1500);
    return () => clearTimeout(timer);
  }, [words, running]);
  return text;
}

function Marked({ text, words, isCode }) {
  const [before, match, after] = splitMatch(text, words, isCode);
  return (
    <>
      {before}
      {match && <mark>{match}</mark>}
      {after}
    </>
  );
}

// The home search box, with matching courses listed under it while typing.
// A combobox: arrows move, Enter opens, Escape closes, focus stays in the box.
export default function HomeSearch() {
  const navigate = useNavigate();
  const { courses } = useCourses();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const placeholder = useTypewriter(EXAMPLES, !q);

  const found = courses && q.trim() ? filterCourses(courses, { q }) : null;
  const rows = found ? found.slice(0, SHOWN) : [];
  // The courses, then "all results". Nothing to pick when nothing matches.
  const count = rows.length ? rows.length + 1 : 0;
  const shown = open && Boolean(found);

  function search(words) {
    const text = words.trim();
    if (!text) {
      navigate('/reviews/all');
      return;
    }
    // Only searches that find a course are worth offering again.
    if (courses && filterCourses(courses, { q: text }).length) saveSearch(browserStorage(), text);
    navigate(`/reviews/all?q=${encodeURIComponent(text)}`);
  }

  function pick(index) {
    const course = rows[index];
    if (!course) {
      search(q);
      return;
    }
    saveSearch(browserStorage(), q);
    navigate(`/courses/${course.id}`);
  }

  function onKeyDown(e) {
    if (e.nativeEvent.isComposing) return; // still choosing characters
    if (e.key === 'Escape') {
      if (shown) e.preventDefault(); // close the list and keep the words
      setOpen(false);
      setActive(-1);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && count) {
      e.preventDefault();
      setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 ? (step > 0 ? 0 : count - 1) : (i + step + count) % count));
    }
  }

  const option = (index) => ({
    id: `home-option-${index}`,
    role: 'option',
    'aria-selected': active === index,
    onClick: () => pick(index),
  });

  return (
    <div className="home-combo">
      <form
        className="home-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (shown && active >= 0) pick(active);
          else search(q);
        }}
      >
        <input
          type="search"
          value={q}
          maxLength={60}
          autoComplete="off"
          role="combobox"
          aria-expanded={shown && count > 0}
          aria-controls="home-options"
          aria-autocomplete="list"
          aria-activedescendant={shown && active >= 0 ? `home-option-${active}` : undefined}
          placeholder={placeholder}
          aria-label="ค้นหาวิชา"
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
        />
        <button type="submit" aria-label="ค้นหา">
          <img src={searchIcon} alt="" width="18" height="18" />
        </button>
      </form>

      <p className="visually-hidden" role="status">
        {shown ? `พบ ${found.length} วิชา` : ''}
      </p>
      {/* Pressing inside the list must not blur the box and close it first. */}
      <div className="suggest" hidden={!shown} onMouseDown={(e) => e.preventDefault()}>
        {shown && count === 0 && <p className="suggest-none">ไม่พบวิชา “{q.trim()}”</p>}
        <ul id="home-options" role="listbox" aria-label="วิชาที่ตรงกัน">
          {shown &&
            rows.map((c, i) => {
              const tag = curriculumTag(c, courses);
              return (
                <li key={c.id} {...option(i)}>
                  <span className="course-row-title">
                    <strong>
                      <Marked text={c.code ?? ''} words={q} isCode />
                    </strong>{' '}
                    <Marked text={c.name} words={q} />
                  </span>
                  <span className="course-row-meta">
                    {c.reviewCount > 0 ? `${c.reviewCount} รีวิว` : 'ยังไม่มีรีวิว'}
                    {tag && <span className="course-tag">{tag}</span>}
                  </span>
                </li>
              );
            })}
          {shown && count > 0 && (
            <li className="suggest-all" {...option(rows.length)}>
              ดูผลทั้งหมด {found.length} วิชา →
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}
