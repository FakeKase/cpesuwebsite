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
- An automatic check compares every part of every writer's name with the cleaned
  text, outside links. It found none.
- Each review gets `postedYear`: the Thai year it was posted, taken from the PDF.
  It is set for all comments, 2563 to 2569. `yearInText` is a year the comment
  itself mentions, such as the term studied, when there is one.
- Each review has an `importKey` (Padlet post number plus a hash of the original
  text), so #8 can stop double imports.

## Result

| | Count |
| --- | --- |
| Reviews to import | 231 (from 234 comments; two split reviews are joined) |
| Ready (`keep`) | 198 |
| For the checker (`check`) | 33 |
| Left out, each with a reason | 25 |

## Decisions (16 Dec 2026)

- **Links to lecture notes are kept.** All 18 comments with a link are marked
  `check`, because each link opens the writer's own drive, which shows their name.
  In 5 of them (C5, C64, C65, C76, C87) the address itself contains the writer's
  username. The team agreed these may be seen, so the cleaned files are in the
  private repo. The "no reviewer names" item is met everywhere except those 5 links.
- **Links to lecturers' slides and old exams are kept.** Complaints go to the
  takedown contact (MP-6), so MP-6 needs to be agreed before launch.
- **Outdated** means only reviews of a lecturer the comments say has left
  (C10–C13, C201). Older reviews are kept, because each shows its year.
- **Risky** posts are left out: personal attacks on a lecturer, a lecturer's
  private life or employment, a retold confrontation with a named lecturer, or
  students working together during an exam (C15, C50, C233, C234, C258).
- Honest criticism of teaching is kept. It is marked `check` when it names a
  lecturer harshly.
- Lecturer names are kept, because course pages filter by lecturer (CR-4).
- Internship reviews (C225, C237) are imported under CPE300.
- Consecutive comments by the same named writer in one post are joined into one
  review (C43–C45, C193+C194). Anonymous comments are never joined.
- Not reviews (questions, requests, empty, jokes) are left out.

## Second check

The files are in `data/padlet-clean/`: `reviews.csv`, `skipped.csv`,
`name-check.txt` and `CHECKLIST.md`. Open the CSV files in a spreadsheet; they are UTF-8.

1. Read all 33 `check` rows in `reviews.csv`. Mark each one keep or skip.
2. Read the 25 rows in `skipped.csv`. Mark any that should come back.
3. Read the `keep` rows quickly for anything risky or outdated that was missed,
   including names of students who are not TAs, and private details.
4. Leave your keep or skip choices as review comments on the pull request. The
   issue owner applies them and reruns the clean-up. Approving the pull request
   records that the check is done.

## For the import (#8)

- C48 says CPE464 became CPE383. C190 says CPE212 became CPE231 Algorithms.
- Some posts repeat a course for each curriculum (regular, international and
  HDS). The `section` column tells them apart.
