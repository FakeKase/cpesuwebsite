-- #15: a site review may leave out the lecturer for now. No course has a
-- lecturer list yet, so requiring one would stop anyone from posting. CR-5
-- notes this. Everything else a site review needs stays required.
ALTER TABLE "Review" DROP CONSTRAINT "Review_site_complete";

ALTER TABLE "Review"
  ADD CONSTRAINT "Review_site_complete" CHECK (
    "source" <> 'SITE' OR (
      "term" IS NOT NULL AND "academicYear" IS NOT NULL
      AND "rating" IS NOT NULL AND "postedOn" IS NOT NULL AND "postedYear" IS NULL
      AND "importKey" IS NULL AND "authorEncrypted" IS NOT NULL AND "authorRef" IS NOT NULL
    )
  );
