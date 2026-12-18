// Imports the cleaned Padlet reviews (#8, IM-3). Safe to run again: each
// review has an importKey, so a second run updates rows instead of adding
// copies. Run the course import (#4) first.
//
//   npm run db:import-padlet -- --dry-run   check the files, no database
//   npm run db:import-padlet                import or update
//   npm run db:import-padlet -- --prune     also delete Padlet reviews that
//                                           are no longer in reviews.csv
//
// A moderator's decision (status) is never changed by a re-run.
import fs from 'node:fs';

const REVIEWS_FILE = new URL('../../data/padlet-clean/reviews.csv', import.meta.url);
const MAP_FILE = new URL('../../data/padlet-clean/course-map.json', import.meta.url);
const COURSES_FILE = new URL('../../data/courses.json', import.meta.url);

// Same comparison as the map was made with: letters and digits only.
const sameName = (a, b) =>
  a.toLowerCase().replace(/[^a-z0-9]/g, '') === b.toLowerCase().replace(/[^a-z0-9]/g, '');

// A small CSV reader for this file: quoted fields may hold commas, quotes
// ("") and line breaks.
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f !== ''));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])));
}

// "CPE 111 PROGRAMMING ..." and "CPE111 PROGRAMMING ..." are the same course.
const tidyCourse = (s) => s.trim().replace(/^([A-Z]{2,4}) (\d{3}) /, '$1$2 ');

function load() {
  const text = fs.readFileSync(REVIEWS_FILE, 'utf8').replace(/^﻿/, '');
  const rows = parseCsv(text);
  const map = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8'));
  const official = JSON.parse(fs.readFileSync(COURSES_FILE, 'utf8')).courses;
  const errors = [];

  // Every mapped course must exist in the official list under that code and name.
  for (const [padlet, entry] of Object.entries(map.courses)) {
    if (entry.skip) continue;
    if (!entry.code || !entry.name) {
      errors.push(`course-map.json: "${padlet}" needs "code" and "name", or "skip".`);
    } else if (!official.some((c) => c.code === entry.code && sameName(c.name, entry.name))) {
      errors.push(
        `course-map.json: "${padlet}" points to ${entry.code} "${entry.name}", which is not in data/courses.json.`,
      );
    }
  }

  const keys = new Set();
  const reviews = [];
  const skipped = new Map();
  rows.forEach((r, i) => {
    const where = `reviews.csv row ${i + 2} (${r.comment_no || '?'})`;
    const entry = map.courses[r.course];
    if (!entry) return errors.push(`${where}: course "${r.course}" is not in course-map.json.`);
    if (!r.importKey) return errors.push(`${where}: importKey is empty.`);
    if (keys.has(r.importKey))
      return errors.push(`${where}: importKey ${r.importKey} is used twice.`);
    keys.add(r.importKey);
    if (r.status !== 'keep')
      return errors.push(`${where}: status is "${r.status}", expected "keep".`);
    const postedYear = Number(r.postedYear);
    if (!Number.isInteger(postedYear) || postedYear < 2540 || postedYear > 2700) {
      return errors.push(
        `${where}: postedYear "${r.postedYear}" must be a Thai year such as 2563.`,
      );
    }
    if (!r.comment.trim()) return errors.push(`${where}: the comment is empty.`);
    if (entry.skip) {
      skipped.set(r.course, (skipped.get(r.course) ?? 0) + 1);
      return;
    }
    const years = r.section.includes('HDS') ? map.yearOrder.hds : map.yearOrder.other;
    reviews.push({
      importKey: r.importKey,
      comment: r.comment.trim(),
      postedYear,
      padletCourse: tidyCourse(r.course),
      code: entry.code,
      name: entry.name,
      years,
    });
  });

  if (errors.length) {
    console.error(`The Padlet files have ${errors.length} problem(s):`);
    for (const e of errors) console.error(`- ${e}`);
    process.exit(1);
  }
  return { reviews, skipped, keys };
}

function printPlan({ reviews, skipped }) {
  const left = [...skipped.values()].reduce((a, b) => a + b, 0);
  const courses = new Set(reviews.map((r) => r.code)).size;
  console.log(
    `${reviews.length} reviews for ${courses} courses. ${left} left out (course not imported):`,
  );
  for (const [course, n] of skipped) console.log(`  ${n} × ${course}`);
}

async function importReviews({ reviews, keys }, { prune }) {
  const envFile = new URL('../../.env', import.meta.url);
  if (!process.env.DATABASE_URL && fs.existsSync(envFile)) process.loadEnvFile(envFile);
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Create .env in the repo root or set DATABASE_URL.');
  }
  const { prisma } = await import('../src/db.js');

  try {
    // Pick each review's course: same code and name, first year in its order.
    const codes = [...new Set(reviews.map((r) => r.code))];
    const courses = await prisma.course.findMany({ where: { code: { in: codes } } });
    const courseFor = (r) => {
      for (const year of r.years) {
        const hit = courses.find(
          (c) => c.code === r.code && c.curriculumYear === year && sameName(c.name, r.name),
        );
        if (hit) return hit;
      }
      return null;
    };
    const missing = new Set(reviews.filter((r) => !courseFor(r)).map((r) => `${r.code} ${r.name}`));
    if (missing.size) {
      throw new Error(
        `These courses are not in the database. Run "npm run db:import-courses" first:\n  ${[...missing].join('\n  ')}`,
      );
    }

    const existing = new Map(
      (await prisma.review.findMany({ where: { source: 'PADLET' } })).map((r) => [r.importKey, r]),
    );
    let created = 0;
    let updated = 0;
    let unchanged = 0;
    await prisma.$transaction(
      async (tx) => {
        for (const r of reviews) {
          const data = {
            courseId: courseFor(r).id,
            comment: r.comment,
            postedYear: r.postedYear,
            padletCourse: r.padletCourse,
          };
          const old = existing.get(r.importKey);
          if (!old) {
            await tx.review.create({ data: { ...data, source: 'PADLET', importKey: r.importKey } });
            created++;
          } else if (Object.entries(data).some(([k, v]) => old[k] !== v)) {
            // Only the imported fields change. status and authorDeleted stay.
            await tx.review.update({ where: { id: old.id }, data });
            updated++;
          } else {
            unchanged++;
          }
        }

        // Padlet reviews whose key is gone from the CSV, or whose course is now
        // left out. The sample seed review counts too.
        const imported = new Set(reviews.map((r) => r.importKey));
        const extra = [...existing.values()].filter((r) => !imported.has(r.importKey));
        if (extra.length && prune) {
          await tx.review.deleteMany({ where: { id: { in: extra.map((r) => r.id) } } });
          console.log(`Deleted ${extra.length} Padlet review(s) that are no longer in the import.`);
        } else if (extra.length) {
          const gone = extra.filter((r) => !keys.has(r.importKey)).length;
          console.log(
            `${extra.length} Padlet review(s) in the database are not in this import (${gone} not in reviews.csv). Kept. Run with --prune to delete them.`,
          );
        }
      },
      { timeout: 60_000 },
    );

    console.log(`Padlet import: ${created} added, ${updated} updated, ${unchanged} unchanged.`);
  } finally {
    await prisma.$disconnect();
  }
}

const loaded = load();
printPlan(loaded);
if (process.argv.includes('--dry-run')) {
  console.log('Dry run: the files are valid. Nothing was written.');
} else {
  await importReviews(loaded, { prune: process.argv.includes('--prune') });
}
