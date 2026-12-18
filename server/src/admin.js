// Moderator queue, review decisions, and identity unmasking (#17, MP-4, MP-5, MP-7, MP-8).
//
// Privacy rules:
// - Ordinary visitors get 403 on every route here.
// - Moderators never receive authorEncrypted, authorRef, or reporterRef.
// - Only key holders can request sealed reviewer identities, and every call
//   writes an IdentityLog row with a written reason. Private keys stay off the server.
import express from 'express';
import { MAX_UNMASK_REASON, cleanUnmaskReason } from '../../shared/moderation-rules.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const fail = (res, status, error) => res.status(status).json({ error });

export function createAdmin({ prisma, sessionOf, roles }) {
  const router = express.Router();
  router.use(express.json({ limit: '32kb' }));
  router.use('/admin', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  function requireSession(req, res, next) {
    const account = sessionOf(req);
    if (!account) return fail(res, 401, 'sign in');
    res.locals.account = account;
    next();
  }

  function requireStaff(req, res, next) {
    if (!roles?.isStaff(res.locals.account)) return fail(res, 403, 'forbidden');
    next();
  }

  function requireModerator(req, res, next) {
    if (!roles?.isModerator(res.locals.account)) return fail(res, 403, 'forbidden');
    next();
  }

  function requireKeyHolder(req, res, next) {
    if (!roles?.isKeyHolder(res.locals.account)) return fail(res, 403, 'forbidden');
    next();
  }

  const safe = (handler) => async (req, res, next) => {
    try {
      await handler(req, res, next);
    } catch (err) {
      console.error('admin:', err.code ?? err.name);
      if (!res.headersSent) fail(res, 500, 'failed');
    }
  };

  async function lockReview(tx, id) {
    const rows = await tx.$queryRaw`
      SELECT "id", "status", "authorDeleted", "authorEncrypted", "source"
      FROM "Review"
      WHERE "id" = ${id}
      FOR UPDATE
    `;
    return rows[0] ?? null;
  }

  router.get(
    '/admin/reports',
    requireSession,
    requireStaff,
    safe(async (req, res) => {
      const rows = await prisma.review.findMany({
        where: {
          status: { in: ['HIDDEN', 'VISIBLE'] },
          reports: { some: { status: 'OPEN' } },
        },
        select: {
          id: true,
          status: true,
          term: true,
          academicYear: true,
          rating: true,
          comment: true,
          source: true,
          postedYear: true,
          padletCourse: true,
          authorDeleted: true,
          course: { select: { id: true, code: true, name: true, curriculumYear: true } },
          lecturer: { select: { id: true, name: true } },
          reports: {
            where: { status: 'OPEN' },
            select: { id: true, reason: true, details: true, createdAt: true },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      const reviews = rows
        .map((r) => ({
          id: r.id,
          status: r.status,
          term: r.term,
          academicYear: r.academicYear,
          rating: r.rating,
          comment: r.comment,
          source: r.source,
          postedYear: r.postedYear,
          padletCourse: r.padletCourse,
          ownerDeleted: r.authorDeleted,
          course: r.course,
          lecturer: r.lecturer,
          reportCount: r.reports.length,
          reports: r.reports,
        }))
        .sort((a, b) => {
          const ta = a.reports[0]?.createdAt?.getTime() ?? 0;
          const tb = b.reports[0]?.createdAt?.getTime() ?? 0;
          return ta - tb || a.id.localeCompare(b.id);
        });

      res.json({ reviews });
    }),
  );

  async function decide(req, res, targetStatus) {
    if (!UUID.test(req.params.id)) return fail(res, 404, 'not found');
    const result = await prisma.$transaction(async (tx) => {
      const review = await lockReview(tx, req.params.id);
      if (!review) return { status: 404, error: 'not found' };
      if (review.status === 'REMOVED') return { status: 409, error: 'already handled' };
      const openCount = await tx.report.count({ where: { reviewId: review.id, status: 'OPEN' } });
      if (review.status !== 'HIDDEN' && openCount === 0) {
        return { status: 409, error: 'already handled' };
      }

      await tx.report.updateMany({
        where: { reviewId: review.id, status: 'OPEN' },
        data: { status: 'RESOLVED' },
      });
      await tx.review.update({
        where: { id: review.id },
        data: { status: targetStatus },
      });
      return {
        status: 200,
        body: {
          reviewId: review.id,
          status: targetStatus,
          ...(targetStatus === 'VISIBLE' && { ownerDeleted: review.authorDeleted }),
        },
      };
    });

    if (result.error) return fail(res, result.status, result.error);
    res.json(result.body);
  }

  router.post(
    '/admin/reviews/:id/restore',
    requireSession,
    requireModerator,
    safe(async (req, res) => {
      await decide(req, res, 'VISIBLE');
    }),
  );

  router.post(
    '/admin/reviews/:id/remove',
    requireSession,
    requireModerator,
    safe(async (req, res) => {
      await decide(req, res, 'REMOVED');
    }),
  );

  router.post(
    '/admin/reviews/:id/unmask',
    requireSession,
    requireKeyHolder,
    safe(async (req, res) => {
      if (!UUID.test(req.params.id)) return fail(res, 404, 'not found');
      const reason = cleanUnmaskReason(req.body?.reason);
      if (!reason) return fail(res, 400, 'empty reason');
      if (reason.length > MAX_UNMASK_REASON) return fail(res, 400, 'reason too long');

      const result = await prisma.$transaction(async (tx) => {
        const review = await lockReview(tx, req.params.id);
        if (!review) return { status: 404, error: 'not found' };
        if (review.source !== 'SITE' || !review.authorEncrypted) {
          return { status: 400, error: 'no identity' };
        }

        const log = await tx.identityLog.create({
          data: {
            reviewId: review.id,
            actorOid: res.locals.account.oid,
            reason,
          },
          select: { id: true, createdAt: true },
        });
        return {
          status: 200,
          body: { reviewId: review.id, sealed: review.authorEncrypted, log },
        };
      });

      if (result.error) return fail(res, result.status, result.error);
      res.json(result.body);
    }),
  );

  router.get(
    '/admin/identity-logs',
    requireSession,
    requireKeyHolder,
    safe(async (req, res) => {
      const logs = await prisma.identityLog.findMany({
        take: 100,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          reviewId: true,
          actorOid: true,
          reason: true,
          createdAt: true,
          review: {
            select: {
              status: true,
              course: { select: { id: true, code: true, name: true, curriculumYear: true } },
            },
          },
        },
      });
      res.json({ logs });
    }),
  );

  return router;
}
