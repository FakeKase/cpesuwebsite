# Padlet clean-up: second check (issue #7)

These cleaned files are in git so the team can check them in pull request #29. The repo is private.
The raw export and the cleaning script stay in `data/raw/`, which git ignores.

## What was done

- Source: the board owner's Padlet export (108 course posts, 259 comments).
- The writer-name column is gone. 73 comments carried a real name.
- Links to lecture notes are **kept**, as the team asked. All 18 comments with a
  link are marked `check`, because each link opens the writer's own OneDrive,
  SharePoint, Google Drive or Notion page, and that page shows the owner's name.
  In 5 of them (C5, C64, C65, C76, C87) the address itself contains the writer's
  name or username.
- Lines where a writer signs their name or class year are removed (C54, C55).
- TA and tutor nicknames (students) are replaced: C107, C119, C141, C144, C194, C223, C224.
- `name-check.txt` checks every part of every writer's name against the cleaned text,
  outside the links. It found none. It also lists the links whose address contains a name.

## Files

| File | What it holds |
| --- | --- |
| `reviews.csv` | 231 reviews to import (234 comments, two split reviews joined). `status` is `keep` (198) or `check` (33). |
| `skipped.csv` | 25 comments left out, each with a reason. |
| `name-check.txt` | Result of the automatic name and link check. |

## What the checker does

1. Read all 33 `check` rows in `reviews.csv`. Change each to `keep` or move it to skipped.
2. Read the 25 rows in `skipped.csv`. Mark any that should come back.
3. Read the `keep` rows quickly for anything risky or outdated that was missed.
   This includes names of students who are not TAs, and private details.
4. Write your name and the date here.

Checked by: ____________  Date: ____________

## Decisions (16 Dec 2026)

- The 5 links whose address shows a writer's username (C5, C64, C65, C76, C87)
  are **kept**. So the "no reviewer names" item is met everywhere except those links.
- All lecture-note links are kept, including lecturers' slides and old exams.
  Complaints go to the takedown contact (MP-6).
- Posting year comes from the board PDF. Only reviews of lecturers who have left are outdated.
- Internship reviews (C225, C237) are imported under CPE300.
- Consecutive comments by the same named writer in one post are joined
  (C43+C44+C45, C193+C194). Anonymous comments are never joined.
- TA nicknames stay replaced with "พี่ TA".
- Names in links are allowed to be seen by the team (16 Dec 2026), so these files
  are shared through the private repo, not a private link.

## Rules used

- **Risky** (left out): personal attacks or private life of a lecturer, a named
  confrontation, or help with cheating on an exam.
- **Outdated** (left out): reviews of a lecturer the comments say has left
  (Sally, C10–C13; the lecturer in C201).
- Honest criticism of teaching is kept. It goes to `check` when it names a
  lecturer harshly.
- Lecturer names are kept, because course pages filter by lecturer (CR-4).

## Still open

- **Year (IM-3): solved.** The CSV has no comment dates, but the board's PDF
  export (`data/raw/padlet.pdf`) does. `postedYear` is now the Thai year each
  comment was posted (2563–2569), for all 259. `yearInText` is the year a
  comment mentions itself, such as the term studied, when it gives one.
- **Course codes for #8:** C48 says CPE464 became CPE383. C190 says CPE212 became
  CPE231 Algorithms. Some posts repeat a course for each curriculum: regular,
  international and HDS (the `section` column).
