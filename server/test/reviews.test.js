// Posting, editing and deleting reviews (#15), against a real database.
// Runs only when TEST_DATABASE_URL points to an empty, migrated database:
//   TEST_DATABASE_URL=postgres://... npm --prefix server test
// It deletes every review and course in that database first.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import express from 'express';
import { createIdentity } from '../src/identity.js';
import { createReviews } from '../src/reviews.js';
import { createAdmin } from '../src/admin.js';
import { createRoles } from '../src/roles.js';
import { decryptSealed } from '../src/unmask.js';
import { currentTerm } from '../../shared/review-rules.js';

const url = process.env.TEST_DATABASE_URL;
const skip = !url && 'set TEST_DATABASE_URL to run the review tests';

let prisma;
let server;
let base;
let privateKey;
let course;
let otherCourse;
let lecturer;
const now = currentTerm();

// The stand-in session: the test says who is signed in with a header.
const sessionOf = (req) => {
  const who = req.headers['x-test-account'];
  return who ? { tid: 'tenant', oid: who } : null;
};

before(async () => {
  if (skip) return;
  process.env.DATABASE_URL = url;
  ({ prisma } = await import('../src/db.js'));
  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  privateKey = keys.privateKey;
  const identity = createIdentity({
    REVIEW_PUBLIC_KEY: keys.publicKey.export({ type: 'spki', format: 'pem' }),
    AUTHOR_REF_SECRET: 'r'.repeat(32),
  });
  const roles = createRoles({
    MODERATOR_OIDS: 'mod-1,mod-2,mod-key',
    KEY_HOLDER_OIDS: 'key-1,mod-key',
  });

  await prisma.identityLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.review.deleteMany();
  await prisma.courseLecturer.deleteMany();
  await prisma.course.deleteMany();
  await prisma.lecturer.deleteMany();
  await prisma.category.deleteMany();
  const category = await prisma.category.create({ data: { name: 'วิชาบังคับ' } });
  course = await prisma.course.create({
    data: {
      code: 'CPE100',
      name: 'Computer Programming',
      curriculumYear: 2564,
      categoryId: category.id,
    },
  });
  otherCourse = await prisma.course.create({
    data: { code: 'CPE101', name: 'Other', curriculumYear: 2564, categoryId: category.id },
  });
  lecturer = await prisma.lecturer.create({ data: { name: 'อ. ตัวอย่าง' } });
  await prisma.courseLecturer.create({ data: { courseId: course.id, lecturerId: lecturer.id } });

  // The same routers, in the same order, as src/index.js.
  const { courses } = await import('../src/courses.js');
  const app = express();
  app.use('/api/courses', courses);
  app.use('/api', createReviews({ prisma, sessionOf, identity }));
  app.use('/api', createAdmin({ prisma, sessionOf, roles }));
  app.use('/off', createReviews({ prisma, sessionOf, identity: createIdentity({}) }));
  app.use('/ro', createReviews({ prisma, sessionOf, identity, readOnly: true }));
  server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  base = `http://localhost:${server.address().port}`;
});

after(async () => {
  server?.close();
  await prisma?.$disconnect();
});

const call = async (method, path, who, body) => {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(who && { 'x-test-account': who }),
      ...(body && { 'content-type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  // CR-8: no answer ever carries the author or reporter identity fields.
  assert.ok(!/author/i.test(text), `${method} ${path} leaked an author field: ${text}`);
  assert.ok(!/reporterRef/i.test(text), `${method} ${path} leaked reporterRef: ${text}`);
  return { status: res.status, body: text ? JSON.parse(text) : null };
};
const good = () => ({
  courseId: course.id,
  term: now.term,
  academicYear: now.academicYear,
  rating: 4,
  comment: 'งานเยอะ แต่ได้ใช้จริง',
});
const unlock = (sealed) =>
  JSON.parse(
    crypto.privateDecrypt(
      { key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
      Buffer.from(sealed.slice(3), 'base64'),
    ),
  );

test('posting needs sign-in, and the keys', { skip }, async () => {
  assert.equal((await call('POST', '/api/reviews', null, good())).status, 401);
  assert.equal((await call('POST', '/off/reviews', 'alice', good())).status, 503);
  assert.equal((await call('GET', '/api/reviews/mine', null)).status, 401);
});

test(
  'read-only refuses posts, edits and reports, but not deleting or withdrawing',
  { skip },
  async () => {
    assert.equal((await call('POST', '/ro/reviews', 'ro-alice', good())).status, 503);
    const own = (await call('POST', '/api/reviews', 'ro-alice', good())).body.review.id;
    const other = (await call('POST', '/api/reviews', 'ro-bob', good())).body.review.id;
    const patched = await call('PATCH', `/ro/reviews/${own}`, 'ro-alice', { ...good(), rating: 1 });
    assert.deepEqual([patched.status, patched.body], [503, { error: 'read only' }]);
    assert.equal(
      (await call('POST', `/ro/reviews/${other}/report`, 'ro-alice', { reason: 'อื่น ๆ' })).status,
      503,
    );
    assert.equal((await prisma.review.findUnique({ where: { id: other } })).status, 'VISIBLE');
    assert.equal((await call('GET', '/ro/reviews/mine', 'ro-alice')).status, 200);
    assert.equal((await call('DELETE', `/ro/reviews/${own}`, 'ro-alice')).status, 204);

    // A report made before read-only can still be withdrawn, and withdrawing the
    // last open one shows the review again.
    assert.equal(
      (await call('POST', `/api/reviews/${other}/report`, 'ro-alice', { reason: 'อื่น ๆ' })).status,
      201,
    );
    assert.equal((await prisma.review.findUnique({ where: { id: other } })).status, 'HIDDEN');
    const withdrawn = await call('DELETE', `/ro/reviews/${other}/report`, 'ro-alice');
    assert.deepEqual([withdrawn.status, withdrawn.body.restored], [200, true]);
    assert.equal((await prisma.review.findUnique({ where: { id: other } })).status, 'VISIBLE');
    await call('DELETE', `/api/reviews/${other}`, 'ro-bob');
  },
);

test('a posted review is visible at once and its author is sealed', { skip }, async () => {
  const res = await call('POST', '/api/reviews', 'alice', { ...good(), lecturerId: lecturer.id });
  assert.equal(res.status, 201);
  assert.equal(res.body.review.status, 'VISIBLE');
  assert.equal(res.body.review.lecturer.name, 'อ. ตัวอย่าง');

  const row = await prisma.review.findUnique({ where: { id: res.body.review.id } });
  assert.deepEqual(unlock(row.authorEncrypted), { v: 1, tid: 'tenant', oid: 'alice' });
  assert.ok(!row.authorEncrypted.includes('alice') && !row.authorRef.includes('alice'));
  // No time of day is stored.
  assert.equal(row.postedOn.toISOString().slice(11), '00:00:00.000Z');

  // Two reviews by one person don't share the sealed text, only the ref.
  const second = await call('POST', '/api/reviews', 'alice', good());
  const row2 = await prisma.review.findUnique({ where: { id: second.body.review.id } });
  assert.notEqual(row.authorEncrypted, row2.authorEncrypted);
  assert.equal(row.authorRef, row2.authorRef);
});

test('a lecturer is optional, but must belong to the course', { skip }, async () => {
  assert.equal(
    (await call('POST', '/api/reviews', 'alice', { ...good(), lecturerId: null })).status,
    201,
  );
  const wrong = await call('POST', '/api/reviews', 'alice', {
    ...good(),
    courseId: otherCourse.id,
    lecturerId: lecturer.id,
  });
  assert.deepEqual([wrong.status, wrong.body.error], [400, 'bad lecturer']);
});

test('bad input is refused', { skip }, async () => {
  const cases = [
    [{ courseId: 999999 }, 'bad course'],
    [{ term: 4 }, 'bad term'],
    [{ academicYear: now.academicYear + 1 }, 'bad term'],
    [{ academicYear: now.academicYear - 7 }, 'bad term'],
    [{ rating: 6 }, 'bad rating'],
    [{ rating: 3.5 }, 'bad rating'],
    [{ comment: '   ' }, 'empty comment'],
    [{ comment: 'ก'.repeat(5001) }, 'comment too long'],
  ];
  for (const [change, error] of cases) {
    const res = await call('POST', '/api/reviews', 'bob', { ...good(), ...change });
    assert.deepEqual([res.status, res.body.error], [400, error], JSON.stringify(change));
  }
  // \r\n counts as one character, so 4,999 + breaks still fits.
  const lines = Array.from({ length: 100 }, () => 'ก'.repeat(49)).join('\r\n');
  assert.equal(
    (await call('POST', '/api/reviews', 'bob', { ...good(), comment: lines })).status,
    201,
  );
});

test('My reviews shows only your own', { skip }, async () => {
  const alice = await call('GET', '/api/reviews/mine', 'alice');
  assert.ok(alice.body.reviews.length >= 3);
  const carol = await call('GET', '/api/reviews/mine', 'carol');
  assert.deepEqual(carol.body.reviews, []);
});

test('only the author can edit or delete, and others get 404', { skip }, async () => {
  const { body } = await call('POST', '/api/reviews', 'alice', good());
  const id = body.review.id;
  assert.equal((await call('GET', `/api/reviews/mine/${id}`, 'carol')).status, 404);
  assert.equal((await call('PATCH', `/api/reviews/${id}`, 'carol', good())).status, 404);
  assert.equal((await call('DELETE', `/api/reviews/${id}`, 'carol')).status, 404);
  assert.equal((await call('PATCH', '/api/reviews/not-a-uuid', 'alice', good())).status, 404);

  const edited = await call('PATCH', `/api/reviews/${id}`, 'alice', {
    ...good(),
    rating: 2,
    comment: 'แก้แล้ว',
    courseId: otherCourse.id,
  });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.review.rating, 2);
  assert.equal(edited.body.review.course.id, course.id); // the course can't change

  assert.equal((await call('DELETE', `/api/reviews/${id}`, 'alice')).status, 204);
  assert.equal(await prisma.review.findUnique({ where: { id } }), null); // never reported: erased
});

test('a hidden review stays for moderators, a removed one is locked', { skip }, async () => {
  const hidden = (await call('POST', '/api/reviews', 'dave', good())).body.review.id;
  const removed = (await call('POST', '/api/reviews', 'dave', good())).body.review.id;
  await prisma.review.update({ where: { id: hidden }, data: { status: 'HIDDEN' } });
  await prisma.review.update({ where: { id: removed }, data: { status: 'REMOVED' } });

  const edit = await call('PATCH', `/api/reviews/${hidden}`, 'dave', {
    ...good(),
    comment: 'edited',
  });
  assert.equal(edit.body.review.status, 'HIDDEN'); // editing doesn't unhide it
  assert.equal((await call('PATCH', `/api/reviews/${removed}`, 'dave', good())).status, 409);

  assert.equal((await call('DELETE', `/api/reviews/${hidden}`, 'dave')).status, 204);
  const kept = await prisma.review.findUnique({ where: { id: hidden } });
  assert.equal(kept.authorDeleted, true);
  const mine = await call('GET', '/api/reviews/mine', 'dave');
  assert.deepEqual(
    mine.body.reviews.map((r) => r.id),
    [removed],
  );
});

test('one course route serves the course page and the write form', { skip }, async () => {
  const list = await call('GET', '/api/courses?q=cpe 100', null);
  assert.deepEqual(
    list.body.courses.map((c) => c.code),
    ['CPE100'],
  );

  // The course page (#9) and the write form (#15) read the same answer.
  const one = await call('GET', `/api/courses/${otherCourse.id}`, null);
  assert.equal(one.status, 200);
  assert.deepEqual(Object.keys(one.body).sort(), [
    'course',
    'courseLecturers',
    'lecturers',
    'reviews',
    'similarCourses',
  ]);
  assert.deepEqual([one.body.course.code, one.body.course.name], ['CPE101', 'Other']);
  assert.deepEqual(one.body.courseLecturers, []);
  const withList = await call('GET', `/api/courses/${course.id}`, null);
  assert.deepEqual(withList.body.courseLecturers, [{ id: lecturer.id, name: 'อ. ตัวอย่าง' }]);
  assert.equal((await call('GET', '/api/courses/abc', null)).status, 400);

  // A review posted the way the form posts shows on the course page at once.
  const posted = await call('POST', '/api/reviews', 'gina', {
    ...good(),
    courseId: otherCourse.id,
    comment: 'เพิ่งโพสต์',
  });
  assert.equal(posted.status, 201);
  const after = await call('GET', `/api/courses/${otherCourse.id}`, null);
  assert.ok(after.body.reviews.some((r) => r.id === posted.body.review.id));
});

test('a null character is dropped, not a server error', { skip }, async () => {
  const res = await call('POST', '/api/reviews', 'hank', { ...good(), comment: 'ดี\u0000มาก' });
  assert.equal(res.status, 201);
  assert.equal(res.body.review.comment, 'ดีมาก');
  const only = await call('POST', '/api/reviews', 'hank', { ...good(), comment: '\u0000' });
  assert.deepEqual([only.status, only.body.error], [400, 'empty comment']);
});

test('ten posts an hour per person', { skip }, async () => {
  const results = [];
  for (let i = 0; i < 11; i++)
    results.push((await call('POST', '/api/reviews', 'erin', good())).status);
  assert.deepEqual(results, [...Array(10).fill(201), 429]);
  assert.equal((await call('POST', '/api/reviews', 'frank', good())).status, 201);
});

test('posts sent all at once still stop at ten', { skip }, async () => {
  const results = await Promise.all(
    Array.from({ length: 30 }, () => call('POST', '/api/reviews', 'ivan', good())),
  );
  const statuses = results.map((r) => r.status);
  assert.equal(statuses.filter((s) => s === 201).length, 10);
  assert.equal(statuses.filter((s) => s === 429).length, 20);
});

test('a refused post does not use up the limit', { skip }, async () => {
  for (let i = 0; i < 12; i++) {
    assert.equal(
      (await call('POST', '/api/reviews', 'judy', { ...good(), rating: 9 })).status,
      400,
    );
  }
  assert.equal((await call('POST', '/api/reviews', 'judy', good())).status, 201);
});

test(
  'reporting a review hides it at once, requires sign-in, and validates input',
  { skip },
  async () => {
    const { body } = await call('POST', '/api/reviews', 'alice', {
      ...good(),
      comment: 'รีวิวทดสอบรายงาน',
    });
    const reviewId = body.review.id;

    // Sign-in and key setup required.
    assert.equal(
      (await call('POST', `/api/reviews/${reviewId}/report`, null, { reason: 'อื่น ๆ' })).status,
      401,
    );
    assert.equal(
      (await call('POST', `/off/reviews/${reviewId}/report`, 'bob', { reason: 'อื่น ๆ' })).status,
      503,
    );
    assert.equal((await call('GET', '/api/reviews/reported', null)).status, 401);

    // Bad inputs and own review refused.
    assert.equal(
      (await call('POST', '/api/reviews/not-a-uuid/report', 'bob', { reason: 'อื่น ๆ' })).status,
      404,
    );
    assert.equal(
      (await call('POST', `/api/reviews/${reviewId}/report`, 'bob', { reason: 'เหตุผลปลอม' }))
        .status,
      400,
    );
    assert.equal(
      (
        await call('POST', `/api/reviews/${reviewId}/report`, 'bob', {
          reason: 'อื่น ๆ',
          details: 'ก'.repeat(501),
        })
      ).status,
      400,
    );
    const own = await call('POST', `/api/reviews/${reviewId}/report`, 'alice', { reason: 'อื่น ๆ' });
    assert.deepEqual([own.status, own.body.error], [400, 'own review']);

    // Valid report hides the review immediately and stores a separate HMAC reporterRef.
    const rep = await call('POST', `/api/reviews/${reviewId}/report`, 'bob', {
      reason: 'ข้อความหยาบคาย หรือโจมตีบุคคล',
      details: '  มีคำไม่สุภาพ\r\n  ',
    });
    assert.equal(rep.status, 201);
    assert.equal(rep.body.reported, true);

    const row = await prisma.review.findUnique({
      where: { id: reviewId },
      include: { reports: true },
    });
    assert.equal(row.status, 'HIDDEN');
    assert.equal(row.reports.length, 1);
    assert.equal(row.reports[0].details, 'มีคำไม่สุภาพ');
    assert.ok(!row.reports[0].reporterRef.includes('bob'));

    // Hidden review is gone from the course page right away.
    const page = await call('GET', `/api/courses/${course.id}`, null);
    assert.ok(!page.body.reviews.some((r) => r.id === reviewId));

    // Reporter sees it in /api/reviews/reported with its lecturerId; other users do not.
    const bobReported = await call('GET', `/api/reviews/reported?courseId=${course.id}`, 'bob');
    assert.deepEqual(bobReported.body.reports, [{ reviewId, lecturerId: null }]);
    const withLecturer = await call('POST', '/api/reviews', 'alice', {
      ...good(),
      lecturerId: lecturer.id,
    });
    assert.equal(
      (
        await call('POST', `/api/reviews/${withLecturer.body.review.id}/report`, 'bob', {
          reason: 'อื่น ๆ',
        })
      ).status,
      201,
    );
    const bobReportedWithLecturer = await call(
      'GET',
      `/api/reviews/reported?courseId=${course.id}`,
      'bob',
    );
    assert.ok(
      bobReportedWithLecturer.body.reports.some(
        (r) => r.reviewId === withLecturer.body.review.id && r.lecturerId === lecturer.id,
      ),
    );
    const otherCourseReported = await call(
      'GET',
      `/api/reviews/reported?courseId=${otherCourse.id}`,
      'bob',
    );
    assert.deepEqual(otherCourseReported.body.reports, []);
    const carolReported = await call('GET', `/api/reviews/reported?courseId=${course.id}`, 'carol');
    assert.deepEqual(carolReported.body.reports, []);

    // Reporting twice while still OPEN is idempotent and creates no duplicate row.
    const dup = await call('POST', `/api/reviews/${reviewId}/report`, 'bob', { reason: 'อื่น ๆ' });
    assert.equal(dup.status, 200);
    assert.equal(await prisma.report.count({ where: { reviewId, status: 'OPEN' } }), 1);
  },
);

test('cancelling a report restores only when no open reports remain', { skip }, async () => {
  const { body } = await call('POST', '/api/reviews', 'alice', {
    ...good(),
    comment: 'รีวิวหลายรายงาน',
  });
  const reviewId = body.review.id;

  assert.equal(
    (await call('POST', `/api/reviews/${reviewId}/report`, 'bob', { reason: 'สแปม หรือโฆษณา' }))
      .status,
    201,
  );
  assert.equal(
    (await call('POST', `/api/reviews/${reviewId}/report`, 'carol', { reason: 'อื่น ๆ' })).status,
    201,
  );

  // Bob cancels while Carol's report is still OPEN -> stays HIDDEN.
  const cancelBob = await call('DELETE', `/api/reviews/${reviewId}/report`, 'bob');
  assert.deepEqual([cancelBob.status, cancelBob.body.restored], [200, false]);
  assert.equal((await prisma.review.findUnique({ where: { id: reviewId } })).status, 'HIDDEN');

  // Bob cannot cancel twice.
  assert.equal((await call('DELETE', `/api/reviews/${reviewId}/report`, 'bob')).status, 404);

  // Carol cancels -> last OPEN report gone -> restored to VISIBLE.
  const cancelCarol = await call('DELETE', `/api/reviews/${reviewId}/report`, 'carol');
  assert.deepEqual([cancelCarol.status, cancelCarol.body.restored], [200, true]);
  assert.equal((await prisma.review.findUnique({ where: { id: reviewId } })).status, 'VISIBLE');
});

test(
  'Padlet reviews can be reported, and restored reviews keep authorDeleted on delete',
  { skip },
  async () => {
    const padlet = await prisma.review.create({
      data: {
        courseId: course.id,
        comment: 'รีวิวจาก Padlet เก่า',
        source: 'PADLET',
        postedYear: 2565,
        importKey: 'test-padlet-report-1',
        padletCourse: 'CPE100 Computer Programming',
      },
    });
    assert.equal(
      (
        await call('POST', `/api/reviews/${padlet.id}/report`, 'bob', {
          reason: 'ข้อมูลไม่เป็นความจริง',
        })
      ).status,
      201,
    );
    assert.equal((await prisma.review.findUnique({ where: { id: padlet.id } })).status, 'HIDDEN');

    // Author deletes a review that was previously reported and resolved back to VISIBLE.
    const owned = (await call('POST', '/api/reviews', 'alice', good())).body.review.id;
    await prisma.report.create({
      data: { reviewId: owned, reporterRef: 'someone', reason: 'อื่น ๆ', status: 'RESOLVED' },
    });
    assert.equal((await call('DELETE', `/api/reviews/${owned}`, 'alice')).status, 204);
    const kept = await prisma.review.findUnique({ where: { id: owned } });
    assert.equal(kept.authorDeleted, true);
  },
);

test('a new report racing the last withdrawal keeps the review hidden', { skip }, async () => {
  for (let i = 0; i < 5; i++) {
    const { body } = await call('POST', '/api/reviews', 'race-author-1', {
      ...good(),
      comment: `race-withdraw-report-${i}`,
    });
    const reviewId = body.review.id;
    assert.equal(
      (await call('POST', `/api/reviews/${reviewId}/report`, 'race1-bob', { reason: 'อื่น ๆ' }))
        .status,
      201,
    );

    const [withdraw, report] = await Promise.all([
      call('DELETE', `/api/reviews/${reviewId}/report`, 'race1-bob'),
      call('POST', `/api/reviews/${reviewId}/report`, 'race1-carol', { reason: 'สแปม หรือโฆษณา' }),
    ]);
    assert.equal(withdraw.status, 200);
    assert.equal(report.status, 201);

    const openCount = await prisma.report.count({ where: { reviewId, status: 'OPEN' } });
    const row = await prisma.review.findUnique({ where: { id: reviewId } });
    assert.equal(openCount, 1);
    assert.equal(row.status, 'HIDDEN');
  }
});

test('two simultaneous withdrawals restore the review cleanly', { skip }, async () => {
  for (let i = 0; i < 5; i++) {
    const { body } = await call('POST', '/api/reviews', 'race-author-2', {
      ...good(),
      comment: `race-two-withdrawals-${i}`,
    });
    const reviewId = body.review.id;
    assert.equal(
      (await call('POST', `/api/reviews/${reviewId}/report`, 'race2-bob', { reason: 'อื่น ๆ' }))
        .status,
      201,
    );
    assert.equal(
      (
        await call('POST', `/api/reviews/${reviewId}/report`, 'race2-carol', {
          reason: 'สแปม หรือโฆษณา',
        })
      ).status,
      201,
    );

    const [cancelBob, cancelCarol] = await Promise.all([
      call('DELETE', `/api/reviews/${reviewId}/report`, 'race2-bob'),
      call('DELETE', `/api/reviews/${reviewId}/report`, 'race2-carol'),
    ]);
    assert.deepEqual([cancelBob.status, cancelCarol.status], [200, 200]);
    assert.equal([cancelBob.body.restored, cancelCarol.body.restored].filter(Boolean).length, 1);

    const openCount = await prisma.report.count({ where: { reviewId, status: 'OPEN' } });
    const row = await prisma.review.findUnique({ where: { id: reviewId } });
    assert.equal(openCount, 0);
    assert.equal(row.status, 'VISIBLE');
  }
});

test('author delete racing a new report never erases an accepted report', { skip }, async () => {
  for (let i = 0; i < 5; i++) {
    const { body } = await call('POST', '/api/reviews', 'race-author-3', {
      ...good(),
      comment: `race-delete-report-${i}`,
    });
    const reviewId = body.review.id;

    const [del, rep] = await Promise.all([
      call('DELETE', `/api/reviews/${reviewId}`, 'race-author-3'),
      call('POST', `/api/reviews/${reviewId}/report`, 'race3-bob', { reason: 'ข้อมูลไม่เป็นความจริง' }),
    ]);
    assert.equal(del.status, 204);

    const row = await prisma.review.findUnique({ where: { id: reviewId } });
    const reportCount = await prisma.report.count({ where: { reviewId } });
    if (rep.status === 201) {
      assert.ok(row);
      assert.equal(row.authorDeleted, true);
      assert.equal(row.status, 'HIDDEN');
      assert.equal(reportCount, 1);
    } else {
      assert.equal(rep.status, 404);
      assert.equal(row, null);
      assert.equal(reportCount, 0);
    }
  }
});

test(
  'admin routes reject signed-out visitors, ordinary users, and wrong roles',
  { skip },
  async () => {
    const posted = (await call('POST', '/api/reviews', 'admin-author-1', good())).body.review.id;
    assert.equal(
      (await call('POST', `/api/reviews/${posted}/report`, 'admin-rep-1', { reason: 'อื่น ๆ' }))
        .status,
      201,
    );

    assert.equal((await call('GET', '/api/admin/reports', null)).status, 401);
    assert.equal((await call('GET', '/api/admin/reports', 'ordinary-student')).status, 403);
    assert.equal(
      (await call('POST', `/api/admin/reviews/${posted}/restore`, 'ordinary-student')).status,
      403,
    );
    assert.equal((await call('POST', `/api/admin/reviews/${posted}/remove`, 'key-1')).status, 403);
    assert.equal(
      (await call('POST', `/api/admin/reviews/${posted}/unmask`, 'mod-1', { reason: 'ตรวจ' }))
        .status,
      403,
    );
    assert.equal((await call('GET', '/api/admin/identity-logs', 'mod-1')).status, 403);
    assert.equal((await call('GET', '/api/admin/reports', 'mod-1')).status, 200);
    assert.equal((await call('GET', '/api/admin/reports', 'key-1')).status, 200);
  },
);

test(
  'moderators can restore or remove reported reviews, and concurrent decisions resolve cleanly',
  { skip },
  async () => {
    const toRestore = (
      await call('POST', '/api/reviews', 'admin-author-2', { ...good(), comment: 'กู้คืนได้' })
    ).body.review.id;
    const toRemove = (
      await call('POST', '/api/reviews', 'admin-author-2', { ...good(), comment: 'ต้องลบออก' })
    ).body.review.id;
    const authorDeletedReported = (
      await call('POST', '/api/reviews', 'admin-author-2', { ...good(), comment: 'เจ้าของลบแล้ว' })
    ).body.review.id;

    assert.equal(
      (
        await call('POST', `/api/reviews/${toRestore}/report`, 'admin-rep-2', {
          reason: 'สแปม หรือโฆษณา',
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await call('POST', `/api/reviews/${toRestore}/report`, 'admin-rep-3', {
          reason: 'อื่น ๆ',
          details: 'ซ้ำ',
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await call('POST', `/api/reviews/${toRemove}/report`, 'admin-rep-2', {
          reason: 'ข้อความหยาบคาย หรือโจมตีบุคคล',
        })
      ).status,
      201,
    );
    assert.equal(
      (
        await call('POST', `/api/reviews/${authorDeletedReported}/report`, 'admin-rep-2', {
          reason: 'ข้อมูลไม่เป็นความจริง',
        })
      ).status,
      201,
    );
    assert.equal(
      (await call('DELETE', `/api/reviews/${authorDeletedReported}`, 'admin-author-2')).status,
      204,
    );

    const queue = await call('GET', '/api/admin/reports', 'mod-1');
    assert.equal(queue.status, 200);
    const restoredEntry = queue.body.reviews.find((r) => r.id === toRestore);
    assert.equal(restoredEntry.reportCount, 2);
    assert.equal(restoredEntry.ownerDeleted, false);
    assert.equal('postedOn' in restoredEntry, false);
    const deletedEntry = queue.body.reviews.find((r) => r.id === authorDeletedReported);
    assert.equal(deletedEntry.ownerDeleted, true);

    // Restore author-deleted review: reports close and status returns to VISIBLE,
    // but course page still hides it because authorDeleted is true.
    const resDeleted = await call(
      'POST',
      `/api/admin/reviews/${authorDeletedReported}/restore`,
      'mod-1',
    );
    assert.deepEqual([resDeleted.status, resDeleted.body.ownerDeleted], [200, true]);
    const courseAfter = await call('GET', `/api/courses/${course.id}`, null);
    assert.ok(!courseAfter.body.reviews.some((r) => r.id === authorDeletedReported));

    // Normal restore puts it back on the course page and marks reports RESOLVED.
    assert.equal(
      (await call('POST', `/api/admin/reviews/${toRestore}/restore`, 'mod-1')).status,
      200,
    );
    const courseWithRestored = await call('GET', `/api/courses/${course.id}`, null);
    assert.ok(courseWithRestored.body.reviews.some((r) => r.id === toRestore));
    assert.equal(await prisma.report.count({ where: { reviewId: toRestore, status: 'OPEN' } }), 0);

    // Same reporter cannot re-report or hide a review a moderator already restored.
    const sameAgain = await call('POST', `/api/reviews/${toRestore}/report`, 'admin-rep-2', {
      reason: 'อื่น ๆ',
    });
    assert.deepEqual(
      [sameAgain.status, sameAgain.body.hidden, sameAgain.body.alreadyHandled],
      [200, false, true],
    );
    assert.equal(await prisma.report.count({ where: { reviewId: toRestore, status: 'OPEN' } }), 0);

    // A new reporter queues an OPEN report without hiding the restored review.
    const otherNew = await call('POST', `/api/reviews/${toRestore}/report`, 'admin-rep-4', {
      reason: 'ข้อมูลไม่เป็นความจริง',
    });
    assert.deepEqual([otherNew.status, otherNew.body.hidden], [201, false]);
    const stillPublic = await call('GET', `/api/courses/${course.id}`, null);
    assert.ok(stillPublic.body.reviews.some((r) => r.id === toRestore));
    const reopenedQueue = await call('GET', '/api/admin/reports', 'mod-1');
    const queuedRestored = reopenedQueue.body.reviews.find((r) => r.id === toRestore);
    assert.deepEqual([queuedRestored?.status, queuedRestored?.reportCount], ['VISIBLE', 1]);
    assert.equal(
      (await call('POST', `/api/admin/reviews/${toRestore}/remove`, 'mod-1')).status,
      200,
    );
    assert.equal(await prisma.report.count({ where: { reviewId: toRestore, status: 'OPEN' } }), 0);

    // Concurrent restore vs remove on toRemove: exactly one 200 and one 409.
    const [resA, resB] = await Promise.all([
      call('POST', `/api/admin/reviews/${toRemove}/restore`, 'mod-1'),
      call('POST', `/api/admin/reviews/${toRemove}/remove`, 'mod-2'),
    ]);
    assert.deepEqual(
      [resA.status, resB.status].sort((a, b) => a - b),
      [200, 409],
    );
    assert.equal(await prisma.report.count({ where: { reviewId: toRemove, status: 'OPEN' } }), 0);
  },
);

test(
  'key holders can unmask site reviews with a logged reason, and identity logs stay protected',
  { skip },
  async () => {
    const reviewId = (
      await call('POST', '/api/reviews', 'secret-student', { ...good(), comment: 'ทดสอบเปิดดูตัวตน' })
    ).body.review.id;
    const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });

    // Validation: reason required and Padlet reviews have no identity.
    assert.equal(
      (await call('POST', `/api/admin/reviews/${reviewId}/unmask`, 'key-1', { reason: '   ' }))
        .status,
      400,
    );
    const padlet = await prisma.review.create({
      data: {
        courseId: course.id,
        comment: 'Padlet ไม่มีตัวตน',
        source: 'PADLET',
        postedYear: 2565,
        importKey: 'test-padlet-unmask-1',
        padletCourse: 'CPE100 Computer Programming',
      },
    });
    assert.equal(
      (await call('POST', `/api/admin/reviews/${padlet.id}/unmask`, 'key-1', { reason: 'ตรวจ' }))
        .status,
      400,
    );

    // Key holder unmasks and decrypts offline.
    const unmask = await call('POST', `/api/admin/reviews/${reviewId}/unmask`, 'mod-key', {
      reason: '  คำร้องเรียนทางการจากภาควิชา\r\n  ',
    });
    assert.equal(unmask.status, 200);
    assert.deepEqual(decryptSealed(privatePem, unmask.body.sealed), {
      v: 1,
      tid: 'tenant',
      oid: 'secret-student',
    });

    const logs = await call('GET', '/api/admin/identity-logs', 'key-1');
    assert.equal(logs.status, 200);
    assert.ok(
      logs.body.logs.some(
        (l) =>
          l.reviewId === reviewId &&
          l.actorOid === 'mod-key' &&
          l.reason === 'คำร้องเรียนทางการจากภาควิชา',
      ),
    );

    // Author deleting a visible review that was unmasked sets authorDeleted instead of erasing the log.
    assert.equal((await call('DELETE', `/api/reviews/${reviewId}`, 'secret-student')).status, 204);
    const kept = await prisma.review.findUnique({ where: { id: reviewId } });
    assert.equal(kept.authorDeleted, true);
    assert.equal(await prisma.identityLog.count({ where: { reviewId } }), 1);

    // Even a direct database delete cannot cascade away a review that has an identity log.
    await assert.rejects(() => prisma.review.delete({ where: { id: reviewId } }));
    assert.equal(await prisma.identityLog.count({ where: { reviewId } }), 1);
  },
);
