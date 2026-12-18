// Course search and filters (#10, CR-4), over the list from GET /api/courses/all.

// ชั้นปี is the first digit of the course code: CPE342 is a third-year course.
export const studyYear = (course) => Number(course.code?.match(/\d/)?.[0]) || null;

export function filterCourses(courses, { q = '', category, year, lecturer, term, rating } = {}) {
  const words = q.trim().toLowerCase();
  const code = words.replace(/\s+/g, '');
  return courses
    .filter(
      (c) =>
        (!words ||
          (c.code ?? '').toLowerCase().includes(code) ||
          c.name.toLowerCase().includes(words)) &&
        (!category || c.category === category) &&
        (!year || studyYear(c) === Number(year)) &&
        (!lecturer || c.lecturers.includes(lecturer)) &&
        (!term || c.terms.includes(term)) &&
        (!rating || c.averageRating >= Number(rating)),
    )
    .sort(
      (a, b) => (a.code ?? '').localeCompare(b.code ?? '') || b.curriculumYear - a.curriculumYear,
    );
}

// Splits a course code or name around the typed words, to make them stand out.
// Codes have no spaces, so "cpe 34" is looked for as "cpe34" in one.
export function splitMatch(text, words, isCode = false) {
  const find = (isCode ? words.replace(/\s+/g, '') : words.trim()).toLowerCase();
  const at = find ? text.toLowerCase().indexOf(find) : -1;
  if (at < 0) return [text, '', ''];
  return [text.slice(0, at), text.slice(at, at + find.length), text.slice(at + find.length)];
}

// For the all-courses page: categories in their set order, courses as sorted.
export function groupByCategory(courses) {
  const groups = new Map();
  for (const c of [...courses].sort((a, b) => a.categoryOrder - b.categoryOrder)) {
    if (!groups.has(c.category)) groups.set(c.category, []);
    groups.get(c.category).push(c);
  }
  return [...groups];
}

// Codes get reused between curricula (CR-3), so two rows can share one. A 2564
// course whose code means something in 2569 is the old one. 2566 is Health Data
// Science, a separate programme, so it is named rather than called old.
export function curriculumTag(course, all) {
  const same = all.filter((c) => c.code && c.code === course.code && c.id !== course.id);
  if (course.curriculumYear === 2564 && same.some((c) => c.curriculumYear === 2569))
    return 'หลักสูตรเดิม';
  if (course.curriculumYear === 2566 && same.length > 0) return 'หลักสูตร 2566';
  return null;
}
