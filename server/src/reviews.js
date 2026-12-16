// Courses for the write form, and posting, editing and deleting reviews (#15).
//
// Privacy rules for this file (CR-8, MP-5, MP-7):
// - No response ever contains authorEncrypted or authorRef. Every query
//   names the fields it returns (SAFE_FIELDS).
// - A review that isn't yours answers 404, the same as one that doesn't
//   exist, so nobody can test whether an id belongs to someone.
// - Errors are logged by their code only, never with the review or account.
import express from 'express';
import {
  MAX_COMMENT, cleanComment, isTermAllowed,
} from '../../shared/review-rules.js';

const POSTS_PER_HOUR = 10;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The fields a review may show, to its author or anyone else.
const SAFE_FIELDS = {
  id: true,
  term: true,
  academicYear: true,
  rating: true,
  comment: true,
  postedOn: true,
  status: true,
  course: { select: { id: true, code: true, name: true, curriculumYear: true } },
  lecturer: { select: { id: true, name: true } },
};

// Today's date in Thailand, as the date column wants it. No time of day: an
// exact time could point to the author.
function today(now = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(now);
  return new Date(`${day}T00:00:00Z`);
}

const fail = (res, status, error) => res.status(status).json({ error });

// Checks the fields a student fills in. Returns { error } or { data }.
async function readReview(prisma, body, courseId) {
  const term = Number(body.term);
  const academicYear = Number(body.academicYear);
  const rating = Number(body.rating);
  const comment = cleanComment(body.comment);
  const lecturerId = body.lecturerId === null || body.lecturerId === undefined || body.lecturerId === ''
    ? null : Number(body.lecturerId);

  if (!Number.isInteger(term) || !Number.isInteger(academicYear) || !isTermAllowed(term, academicYear)) {
    return { error: 'bad term' };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'bad rating' };
  if (!comment) return { error: 'empty comment' };
  if (comment.length > MAX_COMMENT) return { error: 'comment too long' };
  if (lecturerId !== null) {
    // Only a lecturer listed for this course.
    const listed = Number.isInteger(lecturerId) && await prisma.courseLecturer.findUnique({
      where: { courseId_lecturerId: { courseId, lecturerId } },
    });
    if (!listed) return { error: 'bad lecturer' };
  }
  return { data: { term, academicYear, rating, comment, lecturerId } };
}

// sessionOf(req) gives { tid, oid } or null. identity is from identity.js.
export function createReviews({ prisma, sessionOf, identity }) {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));

  // Posts per author in memory, keyed by authorRef. Resets on restart.
  const posted = new Map();
  function overLimit(ref, now = Date.now()) {
    const recent = (posted.get(ref) ?? []).filter((t) => now - t < 60 * 60 * 1000);
    posted.set(ref, recent);
    return recent.length >= POSTS_PER_HOUR;
  }

  // Signed-in routes find the account here. Only authorRef is kept on req.
  function signedIn(req, res, next) {
    if (!identity.available) return fail(res, 503, 'reviews not set up');
    const account = sessionOf(req);
    if (!account) return fail(res, 401, 'sign in');
    res.locals.account = account;
    res.locals.ref = identity.ref(account);
    next();
  }

  // Async errors: log the code only, never the request.
  const safe = (handler) => async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (err) {
      console.error('reviews:', err.code ?? err.name);
      if (!res.headersSent) fail(res, 500, 'failed');
    }
  };

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  // --- Courses (public, CR-1). #21 builds the full course pages.

  router.get('/courses', safe(async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 60);
    const where = q ? {
      OR: [
        { code: { contains: q.replace(/\s+/g, ''), mode: 'insensitive' } },
        { name: { contains: q, mode: 'insensitive' } },
      ],
    } : {};
    const courses = await prisma.course.findMany({
      where,
      select: { id: true, code: true, name: true, curriculumYear: true },
      orderBy: [{ code: 'asc' }, { curriculumYear: 'desc' }],
      take: 20,
    });
    res.json({ courses });
  }));

  router.get('/courses/:id', safe(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 404, 'not found');
    const course = await prisma.course.findUnique({
      where: { id },
      select: {
        id: true, code: true, name: true, curriculumYear: true,
        category: { select: { name: true } },
        lecturers: { select: { lecturer: { select: { id: true, name: true } } } },
      },
    });
    if (!course) return fail(res, 404, 'not found');
    res.json({
      ...course,
      category: course.category.name,
      lecturers: course.lecturers.map((l) => l.lecturer).sort((a, b) => a.name.localeCompare(b.name, 'th')),
    });
  }));

  // --- Reviews

  router.post('/reviews', signedIn, safe(async (req, res) => {
    const courseId = Number(req.body?.courseId);
    const course = Number.isInteger(courseId)
      && await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } });
    if (!course) return fail(res, 400, 'bad course');
    const { error, data } = await readReview(prisma, req.body ?? {}, courseId);
    if (error) return fail(res, 400, error);
    const ref = res.locals.ref;
    if (overLimit(ref)) return fail(res, 429, 'too many reviews');

    const review = await prisma.review.create({
      data: {
        ...data,
        courseId,
        source: 'SITE',
        postedOn: today(),
        authorEncrypted: identity.encrypt(res.locals.account),
        authorRef: ref,
      },
      select: SAFE_FIELDS,
    });
    posted.get(ref).push(Date.now());
    res.status(201).json({ review }); // CR-9: visible at once (status VISIBLE)
  }));

  // My reviews (CR-10): only the signed-in author's, including hidden ones.
  router.get('/reviews/mine', signedIn, safe(async (req, res) => {
    const reviews = await prisma.review.findMany({
      where: { authorRef: res.locals.ref, authorDeleted: false, source: 'SITE' },
      select: SAFE_FIELDS,
      orderBy: [{ postedOn: 'desc' }, { academicYear: 'desc' }, { term: 'desc' }],
    });
    res.json({ reviews });
  }));

  // One of my reviews, to fill the edit form.
  router.get('/reviews/mine/:id', signedIn, safe(async (req, res) => {
    const review = UUID.test(req.params.id) && await prisma.review.findFirst({
      where: { id: req.params.id, authorRef: res.locals.ref, authorDeleted: false, source: 'SITE' },
      select: SAFE_FIELDS,
    });
    if (!review) return fail(res, 404, 'not found');
    res.json({ review });
  }));

  // Finds the signed-in author's own review, or answers 404.
  async function own(req, res) {
    if (!UUID.test(req.params.id)) return null;
    return prisma.review.findFirst({
      where: { id: req.params.id, authorRef: res.locals.ref, authorDeleted: false, source: 'SITE' },
      select: { id: true, courseId: true, status: true },
    });
  }

  router.patch('/reviews/:id', signedIn, safe(async (req, res) => {
    const review = await own(req, res);
    if (!review) return fail(res, 404, 'not found');
    // A moderator removed it: the author can no longer change it.
    if (review.status === 'REMOVED') return fail(res, 409, 'removed');
    const { error, data } = await readReview(prisma, req.body ?? {}, review.courseId);
    if (error) return fail(res, 400, error);
    // The course can't change, and a hidden review stays hidden.
    const updated = await prisma.review.update({ where: { id: review.id }, data, select: SAFE_FIELDS });
    res.json({ review: updated });
  }));

  router.delete('/reviews/:id', signedIn, safe(async (req, res) => {
    const review = await own(req, res);
    if (!review) return fail(res, 404, 'not found');
    if (review.status === 'VISIBLE') {
      // Not under report: erase it. #16 adds reports, and should also keep a
      // review that was reported once and restored.
      await prisma.review.delete({ where: { id: review.id } });
    } else {
      // Reported or removed: keep it for the moderators, but the author is
      // done with it and it never shows again (see schema.prisma).
      await prisma.review.update({ where: { id: review.id }, data: { authorDeleted: true } });
    }
    res.status(204).end();
  }));

  return router;
}
