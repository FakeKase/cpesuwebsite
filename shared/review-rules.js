// Rules for writing a review (#15), shared by the page and the server so both
// check the same way. Plain JavaScript with no imports.

export const MAX_COMMENT = 5000;
export const YEARS_BACK = 6; // how many academic years the semester list offers

// Labels next to the stars (M6). Index = rating.
export const RATING_LABELS = ['', 'ไม่แนะนำ', 'พอใช้', 'ดี', 'ดีมาก', 'ยอดเยี่ยม'];

// Forms send each line break as \r\n. Count it as one character, and ignore
// spaces at the start and end. Null characters are dropped: they can't be
// seen, and the database refuses them.
export function cleanComment(value) {
  return String(value ?? '')
    .replace(/\0/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
}

// The semester that is running, in Thai years. KMUTT's term 1 starts in
// August, term 2 in January and the summer term (3) in June.
export function currentTerm(now = new Date()) {
  // The date in Thailand, whatever the device's time zone.
  const [y, m] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: 'numeric',
  })
    .formatToParts(now)
    .filter((p) => p.type !== 'literal')
    .map((p) => Number(p.value));
  const thai = y + 543;
  if (m >= 8) return { term: 1, academicYear: thai };
  if (m >= 6) return { term: 3, academicYear: thai - 1 };
  return { term: 2, academicYear: thai - 1 };
}

// Every semester from the running one back YEARS_BACK years, newest first.
export function termOptions(now = new Date()) {
  const { term, academicYear } = currentTerm(now);
  const options = [];
  for (let year = academicYear; year > academicYear - YEARS_BACK; year--) {
    for (const t of [3, 2, 1]) {
      if (year === academicYear && t > term) continue; // not started yet
      options.push({ term: t, academicYear: year, label: `${t}/${year}` });
    }
  }
  return options;
}

export function isTermAllowed(term, academicYear, now = new Date()) {
  return termOptions(now).some((o) => o.term === term && o.academicYear === academicYear);
}
