// Made-up sample data for development. The lecturers and reviews are invented,
// and the course details are not checked against the official list (#4).
import { prisma } from '../src/db.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Sample data must never go into the real site.');
}

async function seed() {
  if (await prisma.course.count()) {
    console.log('The database already has courses. Nothing added.');
    return;
  }

  const elective = await prisma.category.create({ data: { name: 'วิชาเลือก', sortOrder: 2 } });
  const required = await prisma.category.create({ data: { name: 'วิชาบังคับ', sortOrder: 1 } });
  const a = await prisma.lecturer.create({ data: { name: 'อ. ตัวอย่าง ก' } });
  const b = await prisma.lecturer.create({ data: { name: 'อ. ตัวอย่าง ข' } });

  const course = (code, name, curriculumYear, category) =>
    prisma.course.create({
      data: {
        code,
        name,
        curriculumYear,
        categoryId: category.id,
        lecturers: { create: [{ lecturerId: a.id }, { lecturerId: b.id }] },
      },
    });

  const ml = await course('CPE342', 'Machine Learning', 2565, elective);
  const java = await course('CPE342', 'Java Programming', 2560, elective);
  await course('CPE231', 'Database Systems', 2565, required);
  await course(null, 'Special Topic: Cloud Infrastructure', 2565, elective);

  const site = (lecturer, academicYear, term, rating, comment) => ({
    source: 'SITE',
    courseId: ml.id,
    lecturerId: lecturer.id,
    academicYear,
    term,
    rating,
    comment,
    postedOn: new Date('2026-12-12'),
    authorEncrypted: 'sample',
    authorRef: 'sample',
  });

  await prisma.review.createMany({
    data: [
      site(a, 2569, 1, 4, 'ตัวอย่าง: งานค่อนข้างเยอะแต่ได้ใช้จริง'),
      site(b, 2568, 2, 5, 'ตัวอย่าง: สอนดี การบ้านได้ลองทำจริง'),
      {
        source: 'PADLET',
        courseId: java.id,
        comment: 'ตัวอย่าง: รีวิวเก่าจาก Padlet ไม่มีคะแนน',
        postedYear: 2563,
        importKey: 'sample-1',
        padletCourse: 'CPE342 JAVA PROGRAMMING LANGUAGE',
      },
    ],
  });
  console.log('Added sample courses and reviews.');
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
