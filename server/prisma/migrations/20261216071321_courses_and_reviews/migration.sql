-- CreateEnum
CREATE TYPE "ReviewSource" AS ENUM ('SITE', 'PADLET');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('VISIBLE', 'HIDDEN', 'REMOVED');

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Course" (
    "id" SERIAL NOT NULL,
    "code" TEXT,
    "name" TEXT NOT NULL,
    "curriculumYear" INTEGER NOT NULL,
    "categoryId" INTEGER NOT NULL,

    CONSTRAINT "Course_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lecturer" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Lecturer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CourseLecturer" (
    "courseId" INTEGER NOT NULL,
    "lecturerId" INTEGER NOT NULL,

    CONSTRAINT "CourseLecturer_pkey" PRIMARY KEY ("courseId","lecturerId")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "courseId" INTEGER NOT NULL,
    "lecturerId" INTEGER,
    "term" INTEGER,
    "academicYear" INTEGER,
    "rating" INTEGER,
    "comment" TEXT NOT NULL,
    "source" "ReviewSource" NOT NULL,
    "postedOn" DATE,
    "postedYear" INTEGER,
    "importKey" TEXT,
    "authorEncrypted" TEXT,
    "authorRef" TEXT,
    "status" "ReviewStatus" NOT NULL DEFAULT 'VISIBLE',
    "authorDeleted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Course_code_curriculumYear_key" ON "Course"("code", "curriculumYear");

-- CreateIndex
CREATE UNIQUE INDEX "Lecturer_name_key" ON "Lecturer"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Review_importKey_key" ON "Review"("importKey");

-- CreateIndex
CREATE INDEX "Review_courseId_academicYear_term_idx" ON "Review"("courseId", "academicYear", "term");

-- CreateIndex
CREATE INDEX "Review_authorRef_idx" ON "Review"("authorRef");

-- AddForeignKey
ALTER TABLE "Course" ADD CONSTRAINT "Course_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseLecturer" ADD CONSTRAINT "CourseLecturer_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CourseLecturer" ADD CONSTRAINT "CourseLecturer_lecturerId_fkey" FOREIGN KEY ("lecturerId") REFERENCES "Lecturer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_lecturerId_fkey" FOREIGN KEY ("lecturerId") REFERENCES "Lecturer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand: Prisma's schema can't express these.

-- A special topic without a code still appears only once per curriculum year.
CREATE UNIQUE INDEX "Course_name_year_without_code_key" ON "Course"("name", "curriculumYear") WHERE "code" IS NULL;

ALTER TABLE "Review"
  ADD CONSTRAINT "Review_rating_range" CHECK ("rating" BETWEEN 1 AND 5),
  ADD CONSTRAINT "Review_term_range" CHECK ("term" BETWEEN 1 AND 3),
  ADD CONSTRAINT "Review_comment_not_blank" CHECK ("comment" ~ '[^[:space:]]'),
  -- CR-5: a review posted on the site is complete.
  ADD CONSTRAINT "Review_site_complete" CHECK (
    "source" <> 'SITE' OR (
      "lecturerId" IS NOT NULL AND "term" IS NOT NULL AND "academicYear" IS NOT NULL
      AND "rating" IS NOT NULL AND "postedOn" IS NOT NULL AND "postedYear" IS NULL
      AND "importKey" IS NULL AND "authorEncrypted" IS NOT NULL AND "authorRef" IS NOT NULL
    )
  ),
  -- IM-2 and IM-3: a Padlet review has a year and a key, and no rating or author.
  ADD CONSTRAINT "Review_padlet_fields" CHECK (
    "source" <> 'PADLET' OR (
      "postedYear" IS NOT NULL AND "importKey" IS NOT NULL AND "postedOn" IS NULL
      AND "rating" IS NULL AND "authorEncrypted" IS NULL AND "authorRef" IS NULL
    )
  );

-- All years are Thai Buddhist years, so 2026 or 25690 is a mistake.
ALTER TABLE "Review"
  ADD CONSTRAINT "Review_academicYear_buddhist" CHECK ("academicYear" BETWEEN 2540 AND 2700),
  ADD CONSTRAINT "Review_postedYear_buddhist" CHECK ("postedYear" BETWEEN 2540 AND 2700);
ALTER TABLE "Course"
  ADD CONSTRAINT "Course_curriculumYear_buddhist" CHECK ("curriculumYear" BETWEEN 2540 AND 2700);
