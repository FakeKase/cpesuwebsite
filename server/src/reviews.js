// Posting, editing and deleting reviews (#15). The course lookups the write
// form uses are in courses.js.
//
// Privacy rules for this file (CR-8, MP-5, MP-7):
// - No response ever contains authorEncrypted or authorRef. Every query
//   names the fields it returns (SAFE_FIELDS).
// - A review that isn't yours answers 404, the same as one that doesn't
//   exist, so nobody can test whether an id belongs to someone.
// - Errors are logged by their code only, never with the review or account.
import express from 'express';
import { MAX_COMMENT, cleanComment, isTermAllowed } from '../../shared/review-rules.js';
import {
  MAX_REPORT_DETAILS,
  cleanReportDetails,
  isReportReason,
} from '../../shared/report-rules.js';

const POSTS_PER_HOUR = 10;
const REPORTS_PER_HOUR = 20;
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
  const lecturerId =
    body.lecturerId === null || body.lecturerId === undefined || body.lecturerId === ''
      ? null
      : Number(body.lecturerId);

  if (
    !Number.isInteger(term) ||
    !Number.isInteger(academicYear) ||
    !isTermAllowed(term, academicYear)
  ) {
    return { error: 'bad term' };
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: 'bad rating' };
  if (!comment) return { error: 'empty comment' };
  if (comment.length > MAX_COMMENT) return { error: 'comment too long' };
  if (lecturerId !== null) {
    // Only a lecturer listed for this course.
    const listed =
      Number.isInteger(lecturerId) &&
      (await prisma.courseLecturer.findUnique({
        where: { courseId_lecturerId: { courseId, lecturerId } },
      }));
    if (!listed) return { error: 'bad lecturer' };
  }
  return { data: { term, academicYear, rating, comment, lecturerId } };
}

// sessionOf(req) gives { tid, oid } or null. identity is from identity.js.
// readOnly (#23) refuses new reviews, edits and new reports. Deleting your own
// review and withdrawing your own report still work.
export function createReviews({ prisma, sessionOf, identity, readOnly = false }) {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));

  // Posts and reports per person in memory, keyed by ref / reporterRef. Resets
  // on restart. takeSlot counts before any await, so bursts sent at once can't
  // slip under the limit. giveBack returns the slot if nothing was saved.
  function createLimiter(maxPerHour) {
    const hits = new Map();
    return {
      takeSlot(ref, now = Date.now()) {
        const recent = (hits.get(ref) ?? []).filter((t) => now - t < 60 * 60 * 1000);
        hits.set(ref, recent);
        if (recent.length >= maxPerHour) return null;
        const slot = { at: now };
        recent.push(slot.at);
        return slot;
      },
      giveBack(ref, slot) {
        const recent = hits.get(ref) ?? [];
        const i = recent.lastIndexOf(slot.at);
        if (i !== -1) recent.splice(i, 1);
      },
    };
  }
  const postLimiter = createLimiter(POSTS_PER_HOUR);
  const reportLimiter = createLimiter(REPORTS_PER_HOUR);

  // Signed-in routes find the account here. Only opaque HMAC refs are kept.
  function signedIn(req, res, next) {
    if (!identity.available) return fail(res, 503, 'reviews not set up');
    const account = sessionOf(req);
    if (!account) return fail(res, 401, 'sign in');
    res.locals.account = account;
    res.locals.ref = identity.ref(account);
    res.locals.reporterRef = identity.reporterRef(account);
    next();
  }

  function writable(req, res, next) {
    if (readOnly) return fail(res, 503, 'read only');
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

  // --- Reviews

  router.post(
    '/reviews',
    writable,
    signedIn,
    safe(async (req, res) => {
      const ref = res.locals.ref;
      const slot = postLimiter.takeSlot(ref); // before any await
      if (!slot) return fail(res, 429, 'too many reviews');
      let saved = false;
      try {
        const courseId = Number(req.body?.courseId);
        const course =
          Number.isInteger(courseId) &&
          (await prisma.course.findUnique({ where: { id: courseId }, select: { id: true } }));
        if (!course) return fail(res, 400, 'bad course');
        const { error, data } = await readReview(prisma, req.body ?? {}, courseId);
        if (error) return fail(res, 400, error);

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
        saved = true;
        res.status(201).json({ review }); // CR-9: visible at once (status VISIBLE)
      } finally {
        if (!saved) postLimiter.giveBack(ref, slot);
      }
    }),
  );

  // Reviews the signed-in visitor currently has an open report on (M12b/D12b).
  router.get(
    '/reviews/reported',
    signedIn,
    safe(async (req, res) => {
      const rawCourseId = req.query.courseId;
      let courseId;
      if (rawCourseId !== undefined && rawCourseId !== '') {
        courseId = Number(rawCourseId);
        if (!Number.isInteger(courseId) || courseId <= 0) return fail(res, 400, 'bad course');
      }
      const rows = await prisma.report.findMany({
        where: {
          reporterRef: res.locals.reporterRef,
          status: 'OPEN',
          review: { status: 'HIDDEN', authorDeleted: false, ...(courseId ? { courseId } : {}) },
        },
        select: { reviewId: true, review: { select: { lecturerId: true } } },
        orderBy: { createdAt: 'desc' },
      });
      res.json({
        reports: rows.map((r) => ({ reviewId: r.reviewId, lecturerId: r.review.lecturerId })),
      });
    }),
  );

  // My reviews (CR-10): only the signed-in author's, including hidden ones.
  router.get(
    '/reviews/mine',
    signedIn,
    safe(async (req, res) => {
      const reviews = await prisma.review.findMany({
        where: { authorRef: res.locals.ref, authorDeleted: false, source: 'SITE' },
        select: SAFE_FIELDS,
        orderBy: [{ postedOn: 'desc' }, { academicYear: 'desc' }, { term: 'desc' }],
      });
      res.json({ reviews });
    }),
  );

  // One of my reviews, to fill the edit form.
  router.get(
    '/reviews/mine/:id',
    signedIn,
    safe(async (req, res) => {
      const review =
        UUID.test(req.params.id) &&
        (await prisma.review.findFirst({
          where: {
            id: req.params.id,
            authorRef: res.locals.ref,
            authorDeleted: false,
            source: 'SITE',
          },
          select: SAFE_FIELDS,
        }));
      if (!review) return fail(res, 404, 'not found');
      res.json({ review });
    }),
  );

  // Finds the signed-in author's own review, or answers 404.
  async function own(req, res) {
    if (!UUID.test(req.params.id)) return null;
    return prisma.review.findFirst({
      where: { id: req.params.id, authorRef: res.locals.ref, authorDeleted: false, source: 'SITE' },
      select: { id: true, courseId: true, status: true },
    });
  }

  router.patch(
    '/reviews/:id',
    writable,
    signedIn,
    safe(async (req, res) => {
      const review = await own(req, res);
      if (!review) return fail(res, 404, 'not found');
      // A moderator removed it: the author can no longer change it.
      if (review.status === 'REMOVED') return fail(res, 409, 'removed');
      const { error, data } = await readReview(prisma, req.body ?? {}, review.courseId);
      if (error) return fail(res, 400, error);
      // The course can't change, and a hidden review stays hidden.
      const updated = await prisma.review.update({
        where: { id: review.id },
        data,
        select: SAFE_FIELDS,
      });
      res.json({ review: updated });
    }),
  );

  // Serialize delete, report, and withdrawal against the same review row.
  async function lockReview(tx, id) {
    const rows = await tx.$queryRaw`
      SELECT "id", "status", "authorDeleted", "authorRef", "source"
      FROM "Review"
      WHERE "id" = ${id}
      FOR UPDATE
    `;
    return rows[0] ?? null;
  }

  router.delete(
    '/reviews/:id',
    signedIn,
    safe(async (req, res) => {
      if (!UUID.test(req.params.id)) return fail(res, 404, 'not found');
      const found = await prisma.$transaction(async (tx) => {
        const review = await lockReview(tx, req.params.id);
        if (
          !review ||
          review.authorRef !== res.locals.ref ||
          review.authorDeleted ||
          review.source !== 'SITE'
        ) {
          return false;
        }
        const [reportCount, logCount] = await Promise.all([
          tx.report.count({ where: { reviewId: review.id } }),
          tx.identityLog.count({ where: { reviewId: review.id } }),
        ]);
        if (review.status === 'VISIBLE' && reportCount === 0 && logCount === 0) {
          // Never reported and never unmasked: erase it. Any review with an
          // audit trail stays hidden from the author instead.
          await tx.review.delete({ where: { id: review.id } });
        } else {
          // Reported or removed: keep it for the moderators, but the author is
          // done with it and it never shows again (see schema.prisma).
          await tx.review.update({ where: { id: review.id }, data: { authorDeleted: true } });
        }
        return true;
      });
      if (!found) return fail(res, 404, 'not found');
      res.status(204).end();
    }),
  );

  // --- Reports (#16, MP-1, MP-2)

  router.post(
    '/reviews/:id/report',
    writable,
    signedIn,
    safe(async (req, res) => {
      if (!UUID.test(req.params.id)) return fail(res, 404, 'not found');
      const reason = req.body?.reason;
      if (!isReportReason(reason)) return fail(res, 400, 'bad reason');
      const details = cleanReportDetails(req.body?.details);
      if (details && details.length > MAX_REPORT_DETAILS) return fail(res, 400, 'details too long');

      const rRef = res.locals.reporterRef;
      const slot = reportLimiter.takeSlot(rRef);
      if (!slot) return fail(res, 429, 'too many reports');
      let saved = false;
      try {
        let outcome;
        try {
          outcome = await prisma.$transaction(async (tx) => {
            const review = await lockReview(tx, req.params.id);
            if (!review || review.authorDeleted || review.status === 'REMOVED') {
              return { status: 404, error: 'not found' };
            }
            if (review.authorRef && review.authorRef === res.locals.ref) {
              return { status: 400, error: 'own review' };
            }

            const existing = await tx.report.findFirst({
              where: { reviewId: review.id, reporterRef: rRef },
              select: { id: true, status: true },
            });
            if (existing) {
              return {
                status: 200,
                reviewId: review.id,
                hidden: review.status === 'HIDDEN',
                alreadyHandled: existing.status === 'RESOLVED',
              };
            }

            const previouslyResolved =
              (await tx.report.count({
                where: { reviewId: review.id, status: 'RESOLVED' },
              })) > 0;

            await tx.report.create({
              data: {
                reviewId: review.id,
                reporterRef: rRef,
                reason,
                details,
                status: 'OPEN',
              },
            });
            const hidden = review.status === 'HIDDEN' || !previouslyResolved;
            if (review.status !== 'HIDDEN' && !previouslyResolved) {
              await tx.review.update({ where: { id: review.id }, data: { status: 'HIDDEN' } });
            }
            return { status: 201, reviewId: review.id, hidden };
          });
        } catch (err) {
          if (err?.code === 'P2002') {
            return res.json({ reported: true, reviewId: req.params.id });
          }
          throw err;
        }

        if (outcome.error) return fail(res, outcome.status, outcome.error);
        const payload = {
          reported: true,
          hidden: outcome.hidden,
          ...(outcome.alreadyHandled && { alreadyHandled: true }),
          reviewId: outcome.reviewId,
        };
        if (outcome.status === 200) return res.json(payload);

        saved = true;
        res.status(201).json(payload);
      } finally {
        if (!saved) reportLimiter.giveBack(rRef, slot);
      }
    }),
  );

  router.delete(
    '/reviews/:id/report',
    signedIn,
    safe(async (req, res) => {
      if (!UUID.test(req.params.id)) return fail(res, 404, 'not found');
      const rRef = res.locals.reporterRef;

      const result = await prisma.$transaction(async (tx) => {
        const review = await lockReview(tx, req.params.id);
        if (!review) return { found: false, restored: false };

        const open = await tx.report.findFirst({
          where: { reviewId: review.id, reporterRef: rRef, status: 'OPEN' },
          select: { id: true },
        });
        if (!open) return { found: false, restored: false };

        await tx.report.delete({ where: { id: open.id } });
        const remaining = await tx.report.count({
          where: { reviewId: review.id, status: 'OPEN' },
        });
        let restored = false;
        if (remaining === 0 && review.status === 'HIDDEN' && !review.authorDeleted) {
          await tx.review.update({ where: { id: review.id }, data: { status: 'VISIBLE' } });
          restored = true;
        }
        return { found: true, restored };
      });

      if (!result.found) return fail(res, 404, 'not found');
      res.json({ cancelled: true, restored: result.restored });
    }),
  );

  return router;
}
