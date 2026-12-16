-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('OPEN', 'RESOLVED');

-- CreateTable
CREATE TABLE "Report" (
    "id" SERIAL NOT NULL,
    "reviewId" TEXT NOT NULL,
    "reporterRef" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Report_reviewId_status_idx" ON "Report"("reviewId", "status");

-- CreateIndex
CREATE INDEX "Report_reporterRef_status_idx" ON "Report"("reporterRef", "status");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Added by hand: one open report per reporter per review, and non-blank reason.
CREATE UNIQUE INDEX "Report_reviewId_reporterRef_open_key" ON "Report"("reviewId", "reporterRef") WHERE "status" = 'OPEN';

ALTER TABLE "Report"
  ADD CONSTRAINT "Report_reason_not_blank" CHECK ("reason" ~ '[^[:space:]]');
