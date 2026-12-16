-- CreateTable
CREATE TABLE "IdentityLog" (
    "id" SERIAL NOT NULL,
    "reviewId" TEXT NOT NULL,
    "actorOid" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IdentityLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "IdentityLog_reviewId_createdAt_idx" ON "IdentityLog"("reviewId", "createdAt");

-- CreateIndex
CREATE INDEX "IdentityLog_createdAt_idx" ON "IdentityLog"("createdAt");

-- AddForeignKey
ALTER TABLE "IdentityLog" ADD CONSTRAINT "IdentityLog_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Added by hand: every identity unmask log must include a non-blank reason (MP-5).
ALTER TABLE "IdentityLog"
  ADD CONSTRAINT "IdentityLog_reason_not_blank" CHECK ("reason" ~ '[^[:space:]]');
