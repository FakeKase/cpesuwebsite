// Public course details and reviews (#9, CR-1, CR-2).
// Only VISIBLE, non-deleted reviews are returned; reviewer identity fields
// (authorEncrypted, authorRef, importKey, postedOn) are never selected.
import express from 'express';

const MAX_INT4 = 2_147_483_647;
const VISIBLE_REVIEW_WHERE = { status: 'VISIBLE', authorDeleted: false };

let dbPromise;
function getPrisma() {
  if (!dbPromise) dbPromise = import('./db.js').then((m) => m.prisma);
  return dbPromise;
}

function summarizeRatings(reviews) {
  const reviewCount = reviews.length;
  let sum = 0;
  let ratedCount = 0;
  for (const r of reviews) {
    if (r.rating !== null) {
      sum += r.rating;
      ratedCount += 1;
    }
  }
  const averageRating = ratedCount > 0 ? Math.round((sum / ratedCount) * 10) / 10 : null;
  return { reviewCount, ratedCount, averageRating };
}

function extractLecturers(reviews) {
  const byId = new Map();
  for (const r of reviews) {
    if (!r.lecturer) continue;
    const entry = byId.get(r.lecturer.id);
    if (entry) {
      entry.count += 1;
    } else {
      byId.set(r.lecturer.id, { id: r.lecturer.id, name: r.lecturer.name, count: 1 });
    }
  }
  return [...byId.values()]
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'th'))
    .map(({ id, name }) => ({ id, name }));
}

// How close another course is to one with no reviews yet. The same course in
// another curriculum (same name, even under a new code) comes first, then the
// same category, then the same curriculum year. A shared code alone means
// nothing: CPE342 is Computer Networks in one curriculum and Machine Learning
// in another.
export function similarity(other, course) {
  const sameName = other.name.trim().toLowerCase() === course.name.trim().toLowerCase() ? 4 : 0;
  return (
    sameName +
    (other.categoryId === course.categoryId ? 2 : 0) +
    (other.curriculumYear === course.curriculumYear ? 1 : 0)
  );
}

export function toSearchRow({ category, lecturers, reviews, ...course }) {
  const { reviewCount, averageRating } = summarizeRatings(reviews);
  const names = [
    ...lecturers.map((l) => l.lecturer.name),
    ...reviews.flatMap((r) => r.lecturer?.name ?? []),
  ];
  const terms = reviews.flatMap((r) =>
    r.term && r.academicYear ? `${r.term}/${r.academicYear}` : [],
  );
  return {
    ...course,
    category: category.name,
    categoryOrder: category.sortOrder,
    reviewCount,
    averageRating,
    lecturers: [...new Set(names)],
    terms: [...new Set(terms)],
  };
}

export const courses = express.Router();

// Search by code or name, for picking a course to review (#15).
courses.get('/', async (req, res) => {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'database not configured' });
  }
  const q = String(req.query.q ?? '')
    .trim()
    .slice(0, 60);
  if (!q) return res.json({ courses: [] });
  try {
    const prisma = await getPrisma();
    const found = await prisma.course.findMany({
      where: {
        OR: [
          { code: { contains: q.replace(/\s+/g, ''), mode: 'insensitive' } },
          { name: { contains: q, mode: 'insensitive' } },
        ],
      },
      select: { id: true, code: true, name: true, curriculumYear: true },
      orderBy: [{ code: 'asc' }, { curriculumYear: 'desc' }],
      take: 20,
    });
    res.json({ courses: found });
  } catch (err) {
    console.error(`courses: search failed (${err?.code ?? err?.name})`);
    res.status(500).json({ error: 'failed to search courses' });
  }
});

// Every course with its numbers, for the search page (#10). The page filters
// them itself. Only totals leave here, never anything about who wrote a review.
courses.get('/all', async (req, res) => {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'database not configured' });
  }
  try {
    const prisma = await getPrisma();
    const found = await prisma.course.findMany({
      select: {
        id: true,
        code: true,
        name: true,
        curriculumYear: true,
        category: { select: { name: true, sortOrder: true } },
        lecturers: { select: { lecturer: { select: { name: true } } } },
        reviews: {
          where: VISIBLE_REVIEW_WHERE,
          select: {
            rating: true,
            term: true,
            academicYear: true,
            lecturer: { select: { name: true } },
          },
        },
      },
    });
    res.json({ courses: found.map(toSearchRow) });
  } catch (err) {
    console.error(`courses: listing failed (${err?.code ?? err?.name})`);
    res.status(500).json({ error: 'failed to list courses' });
  }
});

courses.get('/:id', async (req, res) => {
  const rawId = req.params.id;
  if (!/^[1-9]\d*$/.test(rawId)) {
    return res.status(400).json({ error: 'invalid course id' });
  }
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id > MAX_INT4) {
    return res.status(400).json({ error: 'invalid course id' });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'database not configured' });
  }

  try {
    const prisma = await getPrisma();
    const course = await prisma.course.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        name: true,
        curriculumYear: true,
        categoryId: true,
        category: { select: { name: true } },
        // Every lecturer listed for the course, for the write form (#15).
        lecturers: { select: { lecturer: { select: { id: true, name: true } } } },
        reviews: {
          where: VISIBLE_REVIEW_WHERE,
          orderBy: [
            { academicYear: { sort: 'desc', nulls: 'last' } },
            { term: { sort: 'desc', nulls: 'last' } },
            { postedOn: { sort: 'desc', nulls: 'last' } },
            { postedYear: { sort: 'desc', nulls: 'last' } },
          ],
          select: {
            id: true,
            term: true,
            academicYear: true,
            rating: true,
            comment: true,
            source: true,
            postedYear: true,
            padletCourse: true,
            lecturer: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!course) {
      return res.status(404).json({ error: 'course not found' });
    }

    const { reviewCount, ratedCount, averageRating } = summarizeRatings(course.reviews);
    const lecturers = extractLecturers(course.reviews);

    let similarCourses = [];
    if (reviewCount === 0) {
      const candidates = await prisma.course.findMany({
        where: {
          id: { not: course.id },
          reviews: { some: VISIBLE_REVIEW_WHERE },
        },
        select: {
          id: true,
          code: true,
          name: true,
          curriculumYear: true,
          categoryId: true,
          category: { select: { name: true } },
          reviews: {
            where: VISIBLE_REVIEW_WHERE,
            select: { rating: true },
          },
        },
      });

      similarCourses = candidates
        .map((c) => {
          const stats = summarizeRatings(c.reviews);
          const score = similarity(c, course);
          return {
            score,
            item: {
              id: c.id,
              code: c.code,
              name: c.name,
              curriculumYear: c.curriculumYear,
              category: c.category.name,
              reviewCount: stats.reviewCount,
              averageRating: stats.averageRating,
            },
          };
        })
        .sort(
          (a, b) =>
            b.score - a.score || b.item.reviewCount - a.item.reviewCount || a.item.id - b.item.id,
        )
        .slice(0, 3)
        .map((entry) => entry.item);
    }

    res.json({
      course: {
        id: course.id,
        code: course.code,
        name: course.name,
        curriculumYear: course.curriculumYear,
        category: course.category.name,
        averageRating,
        ratedCount,
        reviewCount,
      },
      lecturers,
      // The write form (#15) offers these. `lecturers` above lists only the
      // ones that have a review, for the filter.
      courseLecturers: course.lecturers
        .map((l) => l.lecturer)
        .sort((a, b) => a.name.localeCompare(b.name, 'th')),
      reviews: course.reviews,
      similarCourses,
    });
  } catch (err) {
    console.error(`courses: loading failed (${err?.code ?? err?.name})`);
    res.status(500).json({ error: 'failed to load course' });
  }
});
