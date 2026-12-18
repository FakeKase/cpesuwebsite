# Padlet clean-up (issue #7)

How the old Padlet reviews were cleaned for import (IM-1, IM-2, IM-3), and what
the second checker does. The cleaned reviews are in `data/padlet-clean/`. The
raw export and the cleaning script stay in `data/raw/`, which git ignores.

## Source

- The board owner's Padlet export: 108 course posts, 259 comments, as CSV files.
- The board's PDF export, which is the only one with comment dates.
- Both are kept in `data/raw/` only.

## What was done

- The writer-name column is gone. 73 of the 259 comments had a real name.
- Lines where a writer signs their name or class year are removed (C54, C55).
- Student TAs' nicknames are replaced with "พี่ TA" (C107, C119, C141, C144, C194, C223, C224).
- Links to a writer's own notes or drive are removed, with the sentence that
  offers them (second check, see below).
- An automatic check compares every part of every writer's name with the cleaned
  text. It found none, and no review holds a link.
- Each review gets `postedYear`: the Thai year it was posted, taken from the PDF.
  It is set for all comments, 2563 to 2569. `yearInText` is a year the comment
  itself mentions, such as the term studied, when there is one.
- Each review has an `importKey` (Padlet post number plus a hash of the original
  text), so #8 can stop double imports.

## Result

|                               | Count                                                 |
| ----------------------------- | ----------------------------------------------------- |
| Reviews to import, all `keep` | 228 (from 231 comments; two split reviews are joined) |
| Left out, each with a reason  | 28                                                    |

## Decisions (16 Dec 2026)

- **Links to writers' notes are removed** (second check). Each one opened the
  writer's own drive, and 5 addresses held a username or university email, so
  they broke "no reviewer names" (#7) and CONTRIBUTING.md. The sentence that
  offers the link goes too. Comments that were only a link (C5, C64, C65, C76,
  C87) are left out.
- A lecturer who wants a review taken down uses the Contact form, with a reply
  within 3 days.
- **Outdated** means only reviews of a lecturer the comments say has left
  (C10–C13). C201 is kept: its lecturer left but was invited back to teach.
  Older reviews are kept, because each shows its year.
- **Risky** posts are left out: personal attacks on a lecturer, a lecturer's
  private life or employment, a retold confrontation with a named lecturer,
  students working together during an exam, or an unproven claim about a named
  lecturer (C15, C50, C118, C233, C258). For C234 only the part about the
  lecturer's family is cut. #18 should write this rule down.
- Honest criticism of teaching is kept, without insults (C193: "very bad" is cut;
  C31: a swear word is replaced).
- Lecturer names are kept, because course pages filter by lecturer (CR-4).
- Internship reviews (C225, C237) are imported under CPE300.
- Consecutive comments by the same named writer in one post are joined into one
  review (C43–C45, C193+C194). Anonymous comments are never joined.
- Not reviews (questions, requests, empty, jokes) are left out.

## Second check (done, PR #29)

The files are in `data/padlet-clean/`: `reviews.csv`, `skipped.csv`,
`name-check.txt` and `CHECKLIST.md`. Open the CSV files in a spreadsheet; they are UTF-8.

The checker read every row and gave a keep or skip choice for each of the 33
rows that needed one. The choices are applied, and the `note` column says what
changed in a row. Every review is now `keep`.

- Left out: C5, C64, C65, C76, C87 (only a link was left), C118.
- Brought back: C96, C201 (TA nickname replaced), C234 (family part cut).
- Links removed: C23, C35, C159, C171, C176, C180, C184, C208, C214, C216,
  C218, C222, C223.
- Wording: C31 (swear word), C193 ("very bad").

Still open, not blocking: could company plus year or daily pay identify the
writer of an internship review (C225, C237)? C168's writer says they were a TA
for the course.

## For the import (#8)

- C48 says CPE464 became CPE383. C190 says CPE212 became CPE231 Algorithms.
- Some posts repeat a course for each curriculum (regular, international and
  HDS). The `section` column tells them apart.
- "CPE 111" and "CPE111" both appear.
- There is no lecturer, term or curriculum-year column. Many comments name the
  lecturer, so the lecturer filter will miss Padlet reviews unless they are tagged.
- The new codes in C48 and C190 are used by other courses in this data, so check
  curriculum years before merging courses.

## The import (#8)

`server/prisma/import-padlet.js` loads `reviews.csv` into the database as
Padlet reviews: no rating, no author, labelled "from Padlet" with `postedYear`.

**Courses.** Most Padlet courses were renumbered in the 2564 curriculum, so
each review goes to the current course with the same name, not the same code.
`data/padlet-clean/course-map.json` lists every Padlet course and where its
reviews go:

- `same name`: the official course has the same English name (39 courses).
- `close name`: matched by hand, with the reason in `why` (6 courses). Please
  check these.
- `skip`: left out. Courses outside the CPE list (CHM, MIC, PRE, STA, CHHD)
  and three special topics with no current course. That is 60 of 228 reviews.

Each review keeps its Padlet course name in `padletCourse`, such as
`CPE122 BASIC CIRCUITS AND ELECTRONICS`, so the page can show what it was
called. The curriculum year is picked per review: HDS sections take the 2566
course first, everything else the 2564 course.

**Running it.** Import the courses first, then the reviews:

```bash
cd server
npm run db:import-courses
npm run db:import-padlet -- --dry-run   # checks the files, no database
npm run db:import-padlet
```

On the server, run the same through `docker compose exec app npm --prefix server run …`.

- Running it again changes nothing: each review's `importKey` is unique, so
  rows are updated instead of copied. A moderator's `status` is kept.
- A changed `reviews.csv` or map updates the rows on the next run.
- A review removed from the CSV, or whose course becomes `skip`, stays until
  you run with `--prune`.
- CI runs the dry run, so a course missing from the map fails the build.
