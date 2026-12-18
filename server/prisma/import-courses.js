// Official CPE course list importer (#4). Idempotent and safe in production.
import fs from 'node:fs';

const COURSES_FILE = new URL('../../data/courses.json', import.meta.url);
const CODE_PATTERN = /^[A-Z]+\d+$/;
const MIN_BUDDHIST_YEAR = 2540;
const MAX_BUDDHIST_YEAR = 2700;

function loadAndValidateData() {
  const raw = fs.readFileSync(COURSES_FILE, 'utf8');
  const data = JSON.parse(raw);

  if (!Array.isArray(data.categories) || data.categories.length === 0) {
    throw new Error('data/courses.json must define a non-empty "categories" array.');
  }
  if (!Array.isArray(data.courses) || data.courses.length === 0) {
    throw new Error('data/courses.json must define a non-empty "courses" array.');
  }

  const categoryNames = new Set();
  for (const [index, category] of data.categories.entries()) {
    if (!category || typeof category.name !== 'string' || !category.name.trim()) {
      throw new Error(`categories[${index}].name must be a non-empty string.`);
    }
    if (!Number.isInteger(category.sortOrder)) {
      throw new Error(`categories[${index}].sortOrder must be an integer.`);
    }
    if (categoryNames.has(category.name)) {
      throw new Error(`Duplicate category name: ${category.name}`);
    }
    categoryNames.add(category.name);
  }

  const seenCoded = new Set();
  const seenUncoded = new Set();
  const summary = new Map();

  const normalizedCourses = data.courses.map((course, index) => {
    if (!course || typeof course !== 'object') {
      throw new Error(`courses[${index}] must be an object.`);
    }

    const { code, name, category, curriculumYear } = course;

    if (code !== null && (typeof code !== 'string' || !CODE_PATTERN.test(code))) {
      throw new Error(`courses[${index}].code "${code}" must be null or match ${CODE_PATTERN}.`);
    }
    if (typeof name !== 'string' || !name.trim()) {
      throw new Error(`courses[${index}].name must be a non-empty string.`);
    }
    const trimmedName = name.trim();

    if (!categoryNames.has(category)) {
      throw new Error(`courses[${index}].category "${category}" is not listed in categories.`);
    }
    if (
      !Number.isInteger(curriculumYear) ||
      curriculumYear < MIN_BUDDHIST_YEAR ||
      curriculumYear > MAX_BUDDHIST_YEAR
    ) {
      throw new Error(
        `courses[${index}].curriculumYear "${curriculumYear}" must be an integer between ${MIN_BUDDHIST_YEAR} and ${MAX_BUDDHIST_YEAR}.`,
      );
    }

    if (code !== null) {
      const key = `${code}:${curriculumYear}`;
      if (seenCoded.has(key)) {
        throw new Error(`Duplicate (code, curriculumYear): (${code}, ${curriculumYear})`);
      }
      seenCoded.add(key);
    } else {
      const key = `${trimmedName}:${curriculumYear}`;
      if (seenUncoded.has(key)) {
        throw new Error(
          `Duplicate uncoded course (name, curriculumYear): (${trimmedName}, ${curriculumYear})`,
        );
      }
      seenUncoded.add(key);
    }

    if (!summary.has(curriculumYear)) {
      summary.set(curriculumYear, new Map());
    }
    const yearSummary = summary.get(curriculumYear);
    yearSummary.set(category, (yearSummary.get(category) ?? 0) + 1);

    return { code, name: trimmedName, category, curriculumYear };
  });

  return { categories: data.categories, courses: normalizedCourses, summary };
}

function printSummary(summary, totalCourses) {
  const years = [...summary.keys()].sort((a, b) => a - b);
  for (const year of years) {
    const counts = summary.get(year);
    const parts = [...counts.entries()].map(([cat, count]) => `${cat}: ${count}`);
    const yearTotal = [...counts.values()].reduce((acc, n) => acc + n, 0);
    console.log(`  ${year}: ${yearTotal} courses (${parts.join(', ')})`);
  }
  console.log(`Total: ${totalCourses} courses`);
}

async function importCourses({ categories, courses, summary }) {
  const envFile = new URL('../../.env', import.meta.url);
  if (!process.env.DATABASE_URL && fs.existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Create .env in the repo root or set DATABASE_URL.');
  }

  const { prisma } = await import('../src/db.js');

  try {
    const categoryIdByName = new Map();
    for (const category of categories) {
      const record = await prisma.category.upsert({
        where: { name: category.name },
        update: { sortOrder: category.sortOrder },
        create: { name: category.name, sortOrder: category.sortOrder },
      });
      categoryIdByName.set(record.name, record.id);
    }

    for (const course of courses) {
      const categoryId = categoryIdByName.get(course.category);
      if (course.code !== null) {
        await prisma.course.upsert({
          where: {
            code_curriculumYear: {
              code: course.code,
              curriculumYear: course.curriculumYear,
            },
          },
          update: {
            name: course.name,
            categoryId,
          },
          create: {
            code: course.code,
            name: course.name,
            curriculumYear: course.curriculumYear,
            categoryId,
          },
        });
      } else {
        const existing = await prisma.course.findFirst({
          where: {
            code: null,
            name: course.name,
            curriculumYear: course.curriculumYear,
          },
        });
        if (existing) {
          await prisma.course.update({
            where: { id: existing.id },
            data: { categoryId },
          });
        } else {
          await prisma.course.create({
            data: {
              code: null,
              name: course.name,
              curriculumYear: course.curriculumYear,
              categoryId,
            },
          });
        }
      }
    }

    console.log(`Synced ${categories.length} categories and ${courses.length} courses:`);
    printSummary(summary, courses.length);
  } finally {
    await prisma.$disconnect();
  }
}

const dryRun = process.argv.includes('--dry-run');
const validated = loadAndValidateData();

if (dryRun) {
  console.log(`Validation passed (${validated.categories.length} categories):`);
  printSummary(validated.summary, validated.courses.length);
} else {
  await importCourses(validated);
}
