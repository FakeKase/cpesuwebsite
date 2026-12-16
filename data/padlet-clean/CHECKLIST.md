# Padlet clean-up: second check (issue #7)

These cleaned files are in git so the team can check them in pull request #29. The repo is private.
The raw export and the cleaning script stay in `data/raw/`, which git ignores.
`docs/padlet-cleanup.md` has the full decisions.

## What was done

- Source: the board owner's Padlet export (108 course posts, 259 comments).
- The writer-name column is gone. 73 comments carried a real name.
- Links to a writer's own notes or drive are removed, with the sentence that
  offers them. Each one showed who the writer was. Comments that were only a
  link (C5, C64, C65, C76, C87) are left out.
- Lines where a writer signs their name or class year are removed (C54, C55).
- TA and tutor nicknames (students) are replaced: C107, C119, C141, C144, C194, C201, C223, C224.
- `name-check.txt` checks every part of every writer's name against the cleaned text.
  It found none, and no review holds a link.

## Files

| File | What it holds |
| --- | --- |
| `reviews.csv` | 228 reviews to import (231 comments, two split reviews joined). All are `keep`; `note` says what the second check changed. |
| `skipped.csv` | 28 comments left out, each with a reason. Links in them are removed. |
| `name-check.txt` | Result of the automatic name and link check. |

## Second check

Done in pull request #29 (16 Dec 2026). Every row was read; the choices are applied.

- Left out: C5, C64, C65, C76, C87 (only a link was left), C118 (unproven claim about a named lecturer).
- Brought back: C96, C201 (lecturer was invited back), C234 (family part cut).
- Links removed: C23, C35, C159, C171, C176, C180, C184, C208, C214, C216, C218, C222, C223.
- Wording: C31 (swear word replaced), C193 ("very bad" dropped).

## Rules used

- **Risky** (left out): personal attacks or private life of a lecturer, a named
  confrontation, help with cheating on an exam, or an unproven claim about a named lecturer.
- **Outdated** (left out): reviews of a lecturer the comments say has left
  (Sally, C10–C13).
- Honest criticism of teaching is kept, without insults.
- Lecturer names are kept, because course pages filter by lecturer (CR-4).
- A lecturer who wants a review taken down uses the Contact form, with a reply within 3 days.

## Still open

- Internship reviews (C225, C237): could company plus year or daily pay identify the writer?
- C168: the writer says they were a TA for the course.
- #18 should write down what "risky" means.
