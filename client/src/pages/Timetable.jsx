import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import data from '../../../data/timetable-2569-2.json';
import backIcon from '../assets/icons/back.svg';
import calendarIcon from '../assets/icons/calendar.svg';
import closeIcon from '../assets/icons/close-muted.svg';
import downIcon from '../assets/icons/down.svg';
import listChevron from '../assets/icons/down-blue.svg';
import { browserStorage } from '../browser-storage.js';
import Footer from '../components/Footer.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { closeDialog } from '../motion.js';
import {
  DAYS,
  FIRST_HOUR,
  LAST_HOUR,
  buildTimetable,
  hours,
  meetingRows,
  roomName,
} from '../timetable.js';

const YEARS = [1, 2, 3, 4];
const STORAGE_KEY = 'timetable-choice';
const HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i);

function readChoice() {
  try {
    const saved = JSON.parse(browserStorage()?.getItem(STORAGE_KEY));
    return {
      programme: data.programmes.some((p) => p.id === saved?.programme) ? saved.programme : '',
      year: YEARS.includes(saved?.year) ? saved.year : 0,
    };
  } catch {
    return { programme: '', year: 0 };
  }
}

function saveChoice(choice) {
  try {
    browserStorage()?.setItem(STORAGE_KEY, JSON.stringify(choice));
  } catch {
    // Storage is full or blocked. The page still works, it just forgets.
  }
}

const DESKTOP = '(min-width: 1024px)';

function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP).matches);
  useEffect(() => {
    const query = window.matchMedia(DESKTOP);
    const change = () => setDesktop(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return desktop;
}

// "PSHD2104" may wrap between its letters and digits in a narrow block.
function Code({ text }) {
  const [, letters, rest] = text.match(/^(\D*)(.*)$/);
  return (
    <>
      {letters}
      <wbr />
      {rest}
    </>
  );
}

// A block has room for two values. More than that are listed in the details.
const rooms = (list) => (list.length <= 2 ? list.map(roomName).join(', ') : 'หลายห้อง');

const dayName = (id) => DAYS.find((d) => d.id === id).name;

function Empty({ title, text }) {
  return (
    <div className="tt-empty">
      <span className="tt-empty-icon">
        <img src={calendarIcon} alt="" width="28" height="28" />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
    </div>
  );
}

function Select({ label, className, value, onChange, children }) {
  return (
    <div className={`select tt-select ${className}`}>
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </select>
      <img src={downIcon} alt="" width="18" height="18" />
    </div>
  );
}

// A block of the grid, placed by its day and time.
function Block({ block, course, days, tagged, desktop, pair, faded, handlers }) {
  const start = hours(block.start);
  const end = hours(block.end);
  const late = end > LAST_HOUR;
  const tag = tagged ? block.cohort : null;
  const name = course.name && <span className="tt-name">{course.name}</span>;

  return (
    <button
      type="button"
      className={`tt-block tt-${course.colour}${late ? ' late' : ''}${faded ? ' faded' : ''}${
        block.lanes > 1 ? ' half' : ''
      }${end - start <= 1 ? ' short' : ''}`}
      style={{
        '--day': days.findIndex((d) => d.id === block.day),
        '--from': start - FIRST_HOUR,
        '--length': Math.min(end, LAST_HOUR) - start,
        '--lane': block.lane,
        '--lanes': block.lanes,
      }}
      aria-haspopup="dialog"
      aria-label={`${course.label}${tag ? ` กลุ่ม ${tag}` : ''} วัน${dayName(block.day)} ${block.start}–${block.end}`}
      {...handlers}
    >
      {/* On phones a pair of groups shares one code, drawn across both. */}
      {(desktop || !pair) && (
        <strong>
          <Code text={course.label} />
          {desktop && tag && ` · ${tag}`}
        </strong>
      )}
      {!desktop && tag && <span className={`tt-tag${pair ? ' under-pair' : ''}`}>{tag}</span>}
      {/* A class that is cut off shows its time first, so the end stays in view (D16f). */}
      {desktop && !late && name}
      {desktop && (
        <span className="tt-meta">
          {rooms(block.rooms)} · {block.start}–{block.end}
        </span>
      )}
      {desktop && late && name}
      {!desktop && late && <span className="tt-until">ถึง {block.end}</span>}
    </button>
  );
}

function Details({ course, cohort, tagged, onClose }) {
  const rows = meetingRows(course, cohort);
  const allRooms = [...new Set(rows.flatMap((r) => r.rooms))];
  const oneRoom = allRooms.length === 1;

  return (
    <>
      <div className="tt-details-head">
        <h2 id="tt-details-title">{course.label}</h2>
        <button type="button" className="tt-close" aria-label="ปิด" onClick={onClose}>
          <img src={closeIcon} alt="" width="20" height="20" />
        </button>
      </div>
      {course.name && <p className="tt-details-name">{course.name}</p>}
      <dl>
        {course.parts.length > 0 && (
          <>
            <dt>วิชาย่อย</dt>
            <dd>
              {course.parts.map((part) => (
                <span key={part.code}>
                  {part.code} {part.name}
                </span>
              ))}
            </dd>
          </>
        )}
        {oneRoom && (
          <>
            <dt>ห้องเรียน</dt>
            <dd>{roomName(allRooms[0])}</dd>
          </>
        )}
        <dt>{oneRoom ? 'เวลาเรียน' : 'เวลาและห้อง'}</dt>
        <dd>
          {rows.map((row) => (
            <span key={row.id}>
              {dayName(row.day)} {row.start}–{row.end}
              {((tagged && row.cohort) || row.sections.length > 0 || !oneRoom) && (
                <small>
                  {[
                    tagged && row.cohort && `กลุ่ม ${row.cohort}`,
                    row.sections.length > 0 && `เซค ${row.sections.join(', ')}`,
                    row.parts.join(', '),
                    !oneRoom && row.rooms.map(roomName).join(', '),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              )}
            </span>
          ))}
        </dd>
        <dt className="tt-colour-label">สี</dt>
        <dd>
          <span className={`tt-dot tt-${course.colour}`} />
        </dd>
      </dl>
    </>
  );
}

// Phones: a sheet from the bottom over a dimmed page (M17).
function Sheet({ course, cohort, tagged, onClose }) {
  const dialog = useRef(null);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return createPortal(
    <dialog
      ref={dialog}
      className="signin tt-sheet"
      aria-labelledby="tt-details-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        closeDialog(dialog.current);
      }}
      onClick={(e) => e.target === dialog.current && closeDialog(dialog.current)}
    >
      <div className="tt-details">
        <Details
          course={course}
          cohort={cohort}
          tagged={tagged}
          onClose={() => closeDialog(dialog.current)}
        />
      </div>
    </dialog>,
    document.body,
  );
}

const CARD_WIDTH = 480;

// Desktop: a card just above the class, or below it when there is no room (D17).
function Card({ course, cohort, tagged, anchor, keyboard, onClose, ...hover }) {
  const card = useRef(null);
  const [place, setPlace] = useState({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const position = () => {
      const at = anchor.getBoundingClientRect();
      // offsetHeight ignores the rise-in transform.
      const height = card.current.offsetHeight;
      const lowest = window.innerHeight - height - 16;
      const above = at.top - height - 4;
      const below = at.bottom + 4;
      // With room on neither side it covers the class, but stays on screen.
      const top = above >= 16 ? above : Math.max(16, Math.min(below, lowest));
      const left = Math.min(at.left, document.documentElement.clientWidth - CARD_WIDTH - 16);
      setPlace({ left: Math.max(16, left) + window.scrollX, top: top + window.scrollY });
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [anchor, course]);

  // The card sits at the end of the page, so Tab has to be handed back to the class.
  function tabOut(e) {
    if (e.key !== 'Tab') return;
    const onCard = e.target === card.current;
    if (e.shiftKey) e.preventDefault();
    else if (onCard) return;
    onClose(); // Focuses the class; a forward Tab then moves on from there.
  }

  // Opened from the keyboard: move into the card, once it has its place.
  useEffect(() => {
    if (keyboard && place.left !== undefined) card.current.focus({ preventScroll: true });
  }, [keyboard, place]);

  return createPortal(
    <div
      ref={card}
      tabIndex={-1}
      className="tt-card tt-details"
      role="dialog"
      aria-labelledby="tt-details-title"
      style={place}
      onKeyDown={tabOut}
      {...hover}
    >
      <Details course={course} cohort={cohort} tagged={tagged} onClose={onClose} />
    </div>,
    document.body,
  );
}

function Timeline({ timetable, desktop }) {
  const { courses, blocks, days, tagged } = timetable;
  const [open, setOpen] = useState(null); // { block, anchor, keyboard }
  const closing = useRef(0);

  const stay = () => clearTimeout(closing.current);
  // A moment's grace, to cross the gap between a class and its card.
  const leave = () => {
    stay();
    closing.current = setTimeout(() => setOpen(null), 150);
  };
  const show = (block, anchor, keyboard = false) => {
    stay();
    setOpen({ block, anchor, keyboard });
  };
  const dismiss = () => {
    open.anchor.focus();
    setOpen(null);
  };
  useEffect(() => () => clearTimeout(closing.current), []);

  useEffect(() => {
    if (!open || !desktop) return undefined;
    const key = (e) => {
      if (e.key !== 'Escape') return;
      open.anchor.focus();
      setOpen(null);
    };
    const press = (e) => {
      if (!e.target.closest('.tt-card, .tt-block')) setOpen(null);
    };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', press);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('pointerdown', press);
    };
  }, [open, desktop]);

  // The card covers nothing a mouse needs, but touch and keyboard only click.
  const mouse = (e) => desktop && e.pointerType === 'mouse';
  const handlers = (block) => ({
    onClick: (e) => show(block, e.currentTarget, e.detail === 0),
    // Movement, not entering: closing a card must not open the class under it.
    onPointerMove: (e) => {
      if (!mouse(e)) return;
      if (open?.block.id === block.id) stay();
      else show(block, e.currentTarget);
    },
    onPointerLeave: (e) => mouse(e) && leave(),
  });

  // Groups A and B of one course at one time.
  const paired = (block) =>
    block.lanes > 1 &&
    blocks.some(
      (other) =>
        other !== block &&
        other.key === block.key &&
        other.day === block.day &&
        other.start === block.start &&
        other.end === block.end,
    );

  const course = open && courses.get(open.block.key);

  return (
    <>
      <div className="tt-grid" style={{ '--days': days.length }}>
        {days.map((day, i) => (
          <span key={day.id} className="tt-day" style={{ '--day': i }}>
            <span aria-hidden="true">{desktop ? day.name : day.short}</span>
            <span className="visually-hidden">{day.name}</span>
          </span>
        ))}
        {HOURS.map((hour, i) => (
          <span
            key={hour}
            className={`tt-hour${hour === LAST_HOUR - 1 ? ' last' : ''}`}
            style={{ '--from': i }}
          >
            {desktop ? `${String(hour).padStart(2, '0')}:00` : hour}
          </span>
        ))}
        {blocks.map((block) => (
          <Block
            key={block.id}
            block={block}
            course={courses.get(block.key)}
            days={days}
            tagged={tagged}
            desktop={desktop}
            pair={paired(block)}
            faded={desktop && open !== null && open.block.key !== block.key}
            handlers={handlers(block)}
          />
        ))}
        {!desktop &&
          blocks
            .filter((b) => b.lane === 0 && paired(b))
            .map((b) => (
              <span
                key={b.id}
                className="tt-pair-code"
                aria-hidden="true"
                style={{
                  '--day': days.findIndex((d) => d.id === b.day),
                  '--from': hours(b.start) - FIRST_HOUR,
                }}
              >
                <Code text={courses.get(b.key).label} />
              </span>
            ))}
      </div>

      {open && !desktop && (
        <Sheet
          course={course}
          cohort={open.block.cohort}
          tagged={tagged}
          onClose={() => setOpen(null)}
        />
      )}
      {open && desktop && (
        <Card
          key={open.block.id}
          course={course}
          cohort={open.block.cohort}
          tagged={tagged}
          anchor={open.anchor}
          keyboard={open.keyboard}
          onClose={dismiss}
          onPointerEnter={stay}
          onPointerLeave={(e) => mouse(e) && leave()}
        />
      )}
    </>
  );
}

// Phones: the whole week as cards, under the grid (M16h).
function WeekList({ timetable }) {
  const { courses, blocks, days, tagged } = timetable;
  const [open, setOpen] = useState(false);

  return (
    <div className="tt-list">
      <button
        type="button"
        className="tt-list-button"
        aria-expanded={open}
        aria-controls="tt-week"
        onClick={() => setOpen(!open)}
      >
        {open ? 'ซ่อนรายการ' : 'ดูแบบรายการ'}
        <img src={listChevron} alt="" width="18" height="18" />
      </button>
      <div id="tt-week" className={`tt-reveal${open ? ' open' : ''}`} inert={!open}>
        <div>
          <div className="tt-week">
            {days
              .filter((day) => blocks.some((b) => b.day === day.id))
              .map((day) => (
                <section key={day.id}>
                  <h2>วัน{day.name}</h2>
                  {blocks
                    .filter((b) => b.day === day.id)
                    .map((block) => {
                      const course = courses.get(block.key);
                      return (
                        <article key={block.id} className={`tt-item tt-${course.colour}`}>
                          <div className="tt-item-time">
                            <strong>{block.start}</strong>
                            <span>{block.end}</span>
                          </div>
                          <div>
                            <h3>{course.label}</h3>
                            {course.name && <p>{course.name}</p>}
                            <p className="tt-item-room">
                              {block.rooms.map(roomName).join(', ')}
                              {tagged && block.cohort && ` · กลุ่ม ${block.cohort}`}
                            </p>
                          </div>
                        </article>
                      );
                    })}
                </section>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// The class timetable (Sprint 4: M16, D16). View only.
export default function Timetable() {
  const desktop = useDesktop();
  const [choice, setChoice] = useState(readChoice);
  const programme = data.programmes.find((p) => p.id === choice.programme);
  const year = programme?.years.find((y) => y.year === choice.year);
  const timetable = useMemo(() => (year ? buildTimetable(year) : null), [year]);

  useEffect(() => {
    document.title = 'ดูตารางเรียน · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  function choose(change) {
    const next = { ...choice, ...change };
    setChoice(next);
    saveChoice(next);
  }

  let content;
  if (!programme || !choice.year) {
    content = <Empty title="เลือกหลักสูตรและชั้นปี" text="แล้วตารางเรียนของคุณจะแสดงที่นี่" />;
  } else if (!timetable?.blocks.length) {
    content = (
      <Empty
        title="ยังไม่ประกาศตารางเรียน"
        text={`${programme.name} · ปี ${choice.year} · ภาคเรียน ${data.term}`}
      />
    );
  } else {
    // A new choice starts with nothing open.
    const key = `${choice.programme}-${choice.year}`;
    content = (
      <>
        {!data.compulsoryChecked && (
          <p className="tt-notice">รายชื่อวิชายังไม่ยืนยัน โปรดตรวจสอบกับภาควิชา</p>
        )}
        <Timeline key={key} timetable={timetable} desktop={desktop} />
        {!desktop && <WeekList key={`list-${key}`} timetable={timetable} />}
      </>
    );
  }

  return (
    <div className="page tt-page">
      <SiteNav current="/timetable" />
      <main className="tt-main">
        <header className="tt-head">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>ดูตารางเรียน</h1>
        </header>
        {desktop && <p className="tt-term">ภาคเรียน {data.term}</p>}

        <div className="tt-picker">
          <Select
            label="หลักสูตร"
            className="tt-programme"
            value={choice.programme}
            onChange={(value) => choose({ programme: value })}
          >
            {!choice.programme && (
              <option value="" disabled>
                เลือกหลักสูตร
              </option>
            )}
            {data.programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
          {desktop ? (
            <div className="tt-years" role="group" aria-label="ชั้นปี">
              {YEARS.map((y) => (
                <button
                  key={y}
                  type="button"
                  className="chip"
                  aria-pressed={choice.year === y}
                  onClick={() => choose({ year: y })}
                >
                  ปี {y}
                </button>
              ))}
            </div>
          ) : (
            <Select
              label="ชั้นปี"
              className="tt-year"
              value={choice.year || ''}
              onChange={(value) => choose({ year: Number(value) })}
            >
              {!choice.year && (
                <option value="" disabled>
                  ชั้นปี
                </option>
              )}
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  ปี {y}
                </option>
              ))}
            </Select>
          )}
        </div>

        {content}

        {!desktop && <p className="tt-term">ภาคเรียน {data.term}</p>}
      </main>
      {desktop && <Footer />}
    </div>
  );
}
