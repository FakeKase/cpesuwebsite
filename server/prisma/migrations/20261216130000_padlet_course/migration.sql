-- #8: keep the course name each Padlet review was posted under. Most Padlet
-- courses were renumbered, so the review now sits under the current course.
ALTER TABLE "Review" ADD COLUMN "padletCourse" TEXT;

-- Padlet rows added before this change (such as the sample seed) take their
-- current course's code and name.
UPDATE "Review" AS r
SET "padletCourse" = COALESCE(c."code" || ' ', '') || c."name"
FROM "Course" AS c
WHERE r."courseId" = c."id" AND r."source" = 'PADLET' AND r."padletCourse" IS NULL;

ALTER TABLE "Review"
  ADD CONSTRAINT "Review_padletCourse_source" CHECK (
    ("source" = 'PADLET' AND "padletCourse" IS NOT NULL)
    OR ("source" <> 'PADLET' AND "padletCourse" IS NULL)
  );
