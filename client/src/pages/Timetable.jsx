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
  COLOURS,
  DAYS,
  FIRST_HOUR,
  LAST_HOUR,
  buildTimetable,
  hours,
  meetingRows,
  paint,
  readColours,
  roomName,
} from '../timetable.js';

const YEARS = [1, 2, 3, 4];
const STORAGE_KEY = 'timetable-choice';
const COLOUR_KEY = 'timetable-colours';
// Thai name and picker value of each of the five colours (M17b).
const SWATCHES = {
  blue: ['น้ำเงิน', '#526ab3'],
  orange: ['ส้ม', '#f15624'],
  yellow: ['เหลือง', '#fcb43e'],
  success: ['เขียว', '#187a43'],
  sky: ['ฟ้า', '#8ed8f8'],
};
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

function savedColours() {
  try {
    return readColours(browserStorage()?.getItem(COLOUR_KEY));
  } catch {
    return {};
  }
}

function save(key, value) {
  try {
    browserStorage()?.setItem(key, JSON.stringify(value));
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
  const colour = paint(course.colour);

  return (
    <button
      type="button"
      className={`tt-block ${colour.className}${late ? ' late' : ''}${faded ? ' faded' : ''}${
        block.lanes > 1 ? ' half' : ''
      }${end - start <= 1 ? ' short' : ''}`}
      style={{
        ...colour.style,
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

// Five colours and the device's own picker (M17b).
function Swatches({ colour, onPick }) {
  const own = colour.startsWith('#');
  const row = useRef(null);

  // A long sheet can open the row below the fold.
  useEffect(() => {
    if (row.current.closest('.tt-sheet')) row.current.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <div ref={row} className="tt-swatches" role="group" aria-label="เลือกสี">
      {COLOURS.map((id) => (
        <button
          key={id}
          type="button"
          className={`tt-swatch tt-${id}`}
          aria-label={SWATCHES[id][0]}
          aria-pressed={colour === id}
          // The row opens under the pointer, so the second half of a double click is not a pick.
          onClick={(e) => e.detail < 2 && onPick(id)}
        >
          <span className="tt-dot" />
        </button>
      ))}
      <label className={`tt-swatch tt-own${own ? ' chosen' : ''}`}>
        <span className="tt-dot" style={own ? { '--solid': colour } : undefined} />
        <input
          type="color"
          aria-label="กำหนดสีเอง"
          value={own ? colour : SWATCHES[colour][1]}
          // Safari does not focus it on click, and the card stays open while it has focus.
          onClick={(e) => e.currentTarget.focus()}
          onChange={(e) => onPick(e.target.value)}
        />
      </label>
    </div>
  );
}

function Details({ course, cohort, tagged, onColour, onClose }) {
  const [picking, setPicking] = useState(false);
  const colour = paint(course.colour);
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
          <button
            type="button"
            className="tt-swatch tt-swatch-open"
            aria-label="เลือกสี"
            aria-expanded={picking}
            onClick={() => setPicking(!picking)}
          >
            <span className={`tt-dot ${colour.className}`} style={colour.style} />
          </button>
        </dd>
      </dl>
      {picking && <Swatches colour={course.colour} onPick={(c) => onColour(course.key, c)} />}
    </>
  );
}

// Phones: a sheet from the bottom over a dimmed page (M17).
function Sheet({ course, cohort, tagged, onColour, onClose }) {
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
          onColour={onColour}
          onClose={() => closeDialog(dialog.current)}
        />
      </div>
    </dialog>,
    document.body,
  );
}

const CARD_WIDTH = 480;

// Desktop: a card just above the class, or below it when there is no room (D17).
function Card({ course, cohort, tagged, anchor, keyboard, onColour, onClose, ...hover }) {
  const card = useRef(null);
  const side = useRef(null);
  const focused = useRef(false);
  const [place, setPlace] = useState({ visibility: 'hidden' });

  useLayoutEffect(() => {
    const position = () => {
      const at = anchor.getBoundingClientRect();
      // offsetHeight ignores the rise-in transform.
      const height = card.current.offsetHeight;
      const lowest = window.innerHeight - height - 16;
      const above = at.top - height - 4;
      const below = at.bottom + 4;
      // The side is picked once: a card that grows must not jump away from the pointer.
      side.current ??= above >= 16 ? 'above' : 'below';
      // With too little room it covers the class, but stays on screen.
      const top =
        side.current === 'above' ? Math.max(16, above) : Math.max(16, Math.min(below, lowest));
      const left = Math.min(at.left, document.documentElement.clientWidth - CARD_WIDTH - 16);
      setPlace({ left: Math.max(16, left) + window.scrollX, top: top + window.scrollY });
    };
    const resized = () => {
      side.current = null;
      position();
    };
    position();
    // Opening the swatches makes the card taller.
    const watch = new ResizeObserver(position);
    watch.observe(card.current);
    window.addEventListener('resize', resized);
    return () => {
      watch.disconnect();
      window.removeEventListener('resize', resized);
    };
  }, [anchor]);

  // The card sits at the end of the page, so Tab has to be handed back to the class.
  function tabOut(e) {
    if (e.key !== 'Tab') return;
    const controls = [...card.current.querySelectorAll('button, input')];
    if (e.shiftKey) {
      if (e.target !== card.current && e.target !== controls[0]) return;
      e.preventDefault();
    } else if (e.target !== controls.at(-1)) return;
    onClose(); // Focuses the class; a forward Tab then moves on from there.
  }

  // Opened from the keyboard: move into the card, once it has its place.
  useEffect(() => {
    if (!keyboard || focused.current || place.left === undefined) return;
    focused.current = true;
    card.current.focus({ preventScroll: true });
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
      <Details
        course={course}
        cohort={cohort}
        tagged={tagged}
        onColour={onColour}
        onClose={onClose}
      />
    </div>,
    document.body,
  );
}

// The device's colour picker opens outside the page, so the pointer seems to leave.
const pickerOpen = () => document.activeElement?.type === 'color';

function Timeline({ timetable, desktop, onColour }) {
  const { courses, blocks, days, tagged } = timetable;
  const [open, setOpen] = useState(null); // { block, anchor, keyboard }
  const closing = useRef(0);

  const stay = () => clearTimeout(closing.current);
  // A moment's grace, to cross the gap between a class and its card.
  const leave = () => {
    stay();
    closing.current = setTimeout(() => {
      if (!pickerOpen()) setOpen(null);
    }, 150);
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
      if (!mouse(e) || pickerOpen()) return;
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
          onColour={onColour}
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
          onColour={onColour}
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
                      const colour = paint(course.colour);
                      return (
                        <article
                          key={block.id}
                          className={`tt-item ${colour.className}`}
                          style={colour.style}
                        >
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

// The class timetable (Sprint 4: M16, D16).
export default function Timetable() {
  const desktop = useDesktop();
  const [choice, setChoice] = useState(readChoice);
  const programme = data.programmes.find((p) => p.id === choice.programme);
  const year = programme?.years.find((y) => y.year === choice.year);
  const [colours, setColours] = useState(savedColours);
  const timetable = useMemo(() => (year ? buildTimetable(year, colours) : null), [year, colours]);

  useEffect(() => {
    document.title = 'ดูตารางเรียน · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  function choose(change) {
    const next = { ...choice, ...change };
    setChoice(next);
    save(STORAGE_KEY, next);
  }

  function pick(course, colour) {
    const next = { ...colours, [course]: colour };
    setColours(next);
    save(COLOUR_KEY, next);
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
        <Timeline key={key} timetable={timetable} desktop={desktop} onColour={pick} />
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
