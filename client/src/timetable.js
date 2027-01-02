// Turns one year of the department's timetable into what the page draws.
// See docs/timetable-brief.md for the rules.

export const DAYS = [
  { id: 'mon', short: 'จ.', name: 'จันทร์' },
  { id: 'tue', short: 'อ.', name: 'อังคาร' },
  { id: 'wed', short: 'พ.', name: 'พุธ' },
  { id: 'thu', short: 'พฤ.', name: 'พฤหัสบดี' },
  { id: 'fri', short: 'ศ.', name: 'ศุกร์' },
  { id: 'sat', short: 'ส.', name: 'เสาร์' },
];

export const COLOURS = ['blue', 'orange', 'yellow', 'success', 'sky'];

// The grid's first and last hour.
export const FIRST_HOUR = 8;
export const LAST_HOUR = 19;

// "08:30" -> 8.5
export const hours = (time) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;

// "CB2301" -> "CB 2301"
export function roomName(room) {
  if (!room) return 'ยังไม่ระบุ';
  if (room === 'ONLINE') return 'ออนไลน์';
  return room.replace(/^([A-Z]+)(\d)/, '$1 $2');
}

const unique = (values) => [...new Set(values)];

const byTime = (a, b) =>
  DAYS.findIndex((d) => d.id === a.day) - DAYS.findIndex((d) => d.id === b.day) ||
  a.start.localeCompare(b.start) ||
  (a.cohort ?? '').localeCompare(b.cohort ?? '');

const sameRooms = (a, b) => a.length === b.length && a.every((room) => b.includes(room));

const sameTime = (a, b) => a.day === b.day && a.start === b.start && a.end === b.end;

// One course at one time in one place is one class, whichever groups attend.
function mergeGroups(blocks) {
  const merged = [];
  for (const block of blocks) {
    const twin = merged.find(
      (b) => b.key === block.key && sameTime(b, block) && sameRooms(b.rooms, block.rooms),
    );
    if (!twin) merged.push(block);
    else if (twin.cohort !== block.cohort) twin.cohort = null;
  }
  return merged;
}

// Classes that meet at the same time sit side by side. Only class groups A and B
// do that in the compulsory lists.
function placeInLanes(blocks) {
  for (const day of DAYS) {
    const today = blocks.filter((b) => b.day === day.id).sort(byTime);
    let cluster = [];
    let laneEnds = [];
    let clusterEnd = '';
    const close = () => cluster.forEach((b) => (b.lanes = laneEnds.length));
    for (const block of today) {
      if (block.start >= clusterEnd) {
        close();
        cluster = [];
        laneEnds = [];
      }
      let lane = laneEnds.findIndex((end) => end <= block.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = block.end;
      block.lane = lane;
      cluster.push(block);
      if (block.end > clusterEnd) clusterEnd = block.end;
    }
    close();
  }
}

export function buildTimetable(year) {
  const courses = new Map();
  const blocks = new Map();

  for (const course of year.courses) {
    // An entry in `compulsory` is a module, or a code when there is no module.
    const entry = course.module ?? course.code;
    const index = year.compulsory.indexOf(entry);
    if (index === -1) continue;
    // Codes are reused for different courses, so the name is part of the key.
    const key = course.module ?? `${course.code} ${course.name}`;

    if (!courses.has(key)) {
      courses.set(key, {
        key,
        label: entry,
        // A module has no name of its own in the data, only its parts do.
        name: course.module ? null : course.name,
        colour: COLOURS[index % COLOURS.length],
        parts: [],
        meetings: [],
      });
    }
    const group = courses.get(key);
    if (course.module) group.parts.push({ code: course.code, name: course.name });

    for (const { day, start, end, cohort, section, room } of course.meetings) {
      group.meetings.push({ day, start, end, cohort, section, room });
      const id = [key, day, start, end, cohort].join('|');
      if (!blocks.has(id)) {
        blocks.set(id, { id, key, day, start, end, cohort, rooms: [] });
      }
      const block = blocks.get(id);
      if (!block.rooms.includes(room)) block.rooms.push(room);
    }
  }

  const all = [...blocks.values()].sort(byTime);
  // Group tags only mean something when there is a group B.
  const tagged = all.some((b) => b.cohort === 'B');
  const list = mergeGroups(all);
  placeInLanes(list);

  return {
    courses,
    blocks: list,
    tagged,
    days: DAYS.filter((d) => d.id !== 'sat' || list.some((b) => b.day === 'sat')),
  };
}

// The rows of the details card: one per time and place, with its groups and sections.
export function meetingRows(course, cohort) {
  const rows = new Map();
  const meetings = course.meetings.filter((m) => !cohort || !m.cohort || m.cohort === cohort);
  const manySections = unique(meetings.map((m) => m.section)).length > 1;

  for (const m of meetings) {
    // Several sections at one time in different rooms each get their own row.
    const id = [m.day, m.start, m.end, m.cohort, manySections ? m.section : ''].join('|');
    if (!rows.has(id)) {
      rows.set(id, {
        id,
        day: m.day,
        start: m.start,
        end: m.end,
        cohort: m.cohort,
        sections: manySections ? [m.section] : [],
        rooms: [],
      });
    }
    const row = rows.get(id);
    if (!row.rooms.includes(m.room)) row.rooms.push(m.room);
  }

  // Sections or groups that share a time and rooms share a row.
  const joined = [];
  for (const row of [...rows.values()].sort(
    (a, b) => byTime(a, b) || a.sections[0] - b.sections[0],
  )) {
    const twin = joined.find((r) => sameTime(r, row) && sameRooms(r.rooms, row.rooms));
    if (!twin) {
      joined.push(row);
      continue;
    }
    twin.sections = unique([...twin.sections, ...row.sections]);
    if (twin.cohort !== row.cohort) twin.cohort = null;
  }
  return joined;
}
