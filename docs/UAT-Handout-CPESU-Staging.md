# CPESU Website — User Acceptance Test (UAT) Handout (read-only launch)

**Site under test:** https://stingage.cpesu.com (staging, running with `READ_ONLY=1`)
**Build:** `main` after the 22 Dec fixes from the [smoke test](Smoke-Test-Results-CPESU-Staging.md)
**Test window:** 23 / 12 / 2026 → 25 / 12 / 2026
**Tester name:** ______________________ **Role:** Student
**Device / OS:** ______________________ **Browser (+ version):** ______________________

---

## 1. What this is

The CPE Student Union is launching a website at cpesu.com built around **course reviews**. On **26 Dec** it launches **read-only**: anyone can find and read reviews, download documents and contact the union. Posting, reporting and moderation open later.

Before launch we want real students to try it on real phones and tell us what is confusing, broken or missing.

You are not testing code. You are checking: **"Can I do what I came here to do, and does it feel right?"**

## 2. Before you start

1. Use **your phone first** (most students will), then repeat the key flows on a laptop if you can.
2. Staging is set up exactly like launch day: **sign-in, writing and reporting are switched off on purpose.** Their buttons should not appear. If you see one, that's a bug (Section 7).
3. Have your **KMUTT Microsoft account** ready for test H7 only.
4. The **Contact form sends a real email** to the union inbox. Start the message with `[UAT]` so it can be ignored.

## 3. How to record results

1. Mark each test in the shared results sheet: **P** (pass), **F** (fail), **B** (blocked / couldn't run) or **N/A**. Add a note when it isn't P.
2. For every **F**, open a GitHub issue with the **Bug** template (`.github/ISSUE_TEMPLATE/bug.yml`). Put the test ID and severity in the title, e.g. `[UAT G5][S3] Back button hard to tap`, attach the screenshot to the issue, and paste the issue link into the sheet.
3. No GitHub account? Send the same details and screenshot to ______________________ and they will open the issue for you.

Please **do not** include passwords or one-time codes anywhere.

Severity guide for failures:

| Level          | Meaning                                                     |
| -------------- | ----------------------------------------------------------- |
| **S1 Blocker** | Can't complete a core flow, data leak, or the site is down  |
| **S2 Major**   | Flow works but with a serious problem or confusing dead end |
| **S3 Minor**   | Wrong wording, small layout glitch, cosmetic                |

---

## 4. B. Reading reviews

| ID  | Steps                                                                                                            | Expected                                                                                                                                                                         | Result | Notes |
| --- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| B1  | Open `/`.                                                                                                        | Landing page shows three cards: รีวิววิชา, เอกสาร, ติดต่อเรา & ส่งเอกสาร, plus Facebook / Instagram in the footer.                                                                     |        |       |
| B2  | Tap **รีวิววิชา**.                                                                                                  | "วิชานี้ดีมั้ย?" search page with the note "ทุกรีวิวไม่แสดงชื่อผู้เขียน" and a link to the review rules.                                                                                        |        |       |
| B3  | Search a course **code** (e.g. `CPE342`).                                                                        | Matching course(s) appear.                                                                                                                                                       |        |       |
| B4  | Search a course **English name** (e.g. `Machine Learning`).                                                      | Matching course(s) appear. Typing a nonsense word shows a "not found" message, no error. (Course names are English only for now, so Thai searches are expected to find nothing.) |        |       |
| B5  | Tap **ดูวิชาทั้งหมด →**.                                                                                             | Full course list. Try the filters (category, year, rating). Lecturer and term filters may be greyed out; that's expected for now.                                                |        |       |
| B6  | Open a course page.                                                                                              | Name, code, category, curriculum year and its reviews are shown. Reviews show **no author names**.                                                                               |        |       |
| B7  | Find a review imported from Padlet.                                                                              | It is marked "จาก Padlet" (with year if known).                                                                                                                                  |        |       |
| B8  | Check a course that has **no reviews** (e.g. `/courses/19`).                                                     | "ยังไม่มีใครรีวิววิชานี้", no crash, and **no** "เขียนรีวิวแรก" button.                                                                                                                     |        |       |
| B9  | Compare two courses with the **same code but different curriculum year** (e.g. `/courses/60` and `/courses/19`). | They are separate pages, not mixed together.                                                                                                                                     |        |       |

## 5. H. Read-only mode

| ID  | Steps                                                                                                                                                                                                                                                                                                    | Expected                                                                                                  | Result | Notes |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------ | ----- |
| H1  | Look at the top menu on `/reviews`, on a phone and on a laptop (open the phone menu too).                                                                                                                                                                                                                | **No** เข้าสู่ระบบ button and no avatar anywhere.                                                            |        |       |
| H2  | Open a course that has reviews (e.g. `/courses/60`).                                                                                                                                                                                                                                                     | **No** เขียนรีวิว button (side card or bottom bar) and **no** `…` / report menu on reviews.                  |        |       |
| H3  | Type `/courses/60/review` into the address bar.                                                                                                                                                                                                                                                          | "ระบบเขียนรีวิวปิดชั่วคราว". No review form.                                                                    |        |       |
| H4  | Type `/reviews/write` into the address bar.                                                                                                                                                                                                                                                              | "ระบบเขียนรีวิวปิดชั่วคราว". No review form.                                                                    |        |       |
| H5  | **While signed out** (before H7), type `/my-reviews` into the address bar.                                                                                                                                                                                                                               | "ระบบเขียนรีวิวปิดชั่วคราว". No sign-in prompt.                                                                 |        |       |
| H6  | Open `/admin` while signed out.                                                                                                                                                                                                                                                                          | Prompt to sign in with a KMUTT account that has admin rights (admins can still sign in during read-only). |        |       |
| H7  | On `/admin`, sign in with **your own KMUTT** account.                                                                                                                                                                                                                                                    | "ไม่มีสิทธิ์เข้าถึงหน้านี้". No reports visible.                                                                    |        |       |
| H8  | **Developer only.** From a terminal: `curl -i -X POST https://stingage.cpesu.com/api/reviews -H 'content-type: application/json' -d '{}'`, then the same for `-X PATCH …/api/reviews/<any-review-id>` and `-X POST …/api/reviews/<any-review-id>/report`. Also `curl https://stingage.cpesu.com/api/me`. | Each write answers **503** `{"error":"read only"}`. `/api/me` includes `"readOnly":true`.                 |        |       |

## 6. F. Documents, Contact, Rules, Privacy and the rest of the site

| ID  | Steps                                                                                                                | Expected                                                                                                      | Result | Notes |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| F1  | Open **เอกสาร**.                                                                                                     | List of forms/guides with category chips and search.                                                          |        |       |
| F2  | Search a document by name; choose a category.                                                                        | List narrows correctly. No match shows "ไม่พบเอกสาร".                                                          |        |       |
| F3  | Tap a document.                                                                                                      | File downloads with its Thai name (note file name and size). If it fails, a clear message appears.            |        |       |
| F4  | Open **ติดต่อเรา**. Submit empty.                                                                                      | Errors for email, topic and message.                                                                          |        |       |
| F5  | Enter a bad email (`abc`).                                                                                           | "รูปแบบอีเมลไม่ถูกต้อง…".                                                                                          |        |       |
| F6  | Enter a non-KMUTT email, valid otherwise.                                                                            | Soft note "ไม่ใช่อีเมล KMUTT แต่ยังส่งได้ตามปกติ". Sending still works.                                               |        |       |
| F7  | Topic **ส่งเอกสาร** with no attachment.                                                                               | "กรุณาแนบไฟล์อย่างน้อย 1 ไฟล์".                                                                                    |        |       |
| F8  | Attach a `.docx`, then 4 files, then files > 10 MB total.                                                            | Rejected with the right message (PDF/JPG/PNG only, max 3 files, 10 MB).                                       |        |       |
| F9  | Send a valid message starting with `[UAT]` (topics: ทั่วไป, รีวิววิชา, อื่น ๆ). **One tester only:** ______________________ | "ส่งข้อความแล้ว — เราจะตอบกลับที่ <your email>". Union inbox receives it with **reply-to = your email**.            |        |       |
| F10 | Open **กฎการรีวิว** (from the course review home) and **นโยบายความเป็นส่วนตัว** (footer).                                 | Both pages open, are readable on a phone, and the privacy notice covers the **whole site**, not only reviews. |        |       |
| F11 | On the rules page, tap the link to **ติดต่อเรา**.                                                                      | Goes to the contact form.                                                                                     |        |       |
| F12 | Tap **ร้านค้า** in the menu.                                                                                           | Opens https://shop.cpesu.com.                                                                                 |        |       |
| F13 | Open a made-up URL (`/xyz`).                                                                                         | "ไม่พบหน้านี้" page with a visible link or button back to the home page.                                          |        |       |
| F14 | Tap Facebook and Instagram in the footer.                                                                            | Correct union pages open.                                                                                     |        |       |

## 7. G. Phone, speed and general feel

| ID  | Check                                                                           | Expected                                                           | Result | Notes |
| --- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------ | ----- |
| G1  | Landing page on a small phone.                                                  | Logo, heading and footer are centred; no sideways scrolling.       |        |       |
| G2  | Rotate phone to landscape on `/reviews` and a course page.                      | Still usable; you can read reviews without fighting sticky bars.   |        |       |
| G3  | Page load on **mobile data** (Wi-Fi off).                                       | Pages feel fast (under ~3 seconds) — note any slow page.           |        |       |
| G4  | Text size / Thai text rendering.                                                | No cut-off or overlapping Thai text; tone marks display correctly. |        |       |
| G5  | Tap targets: back (กลับ), menu (เมนู), search box, อ่านเพิ่มเติม, filter chips.       | Easy to tap with a thumb, no mis-taps.                             |        |       |
| G6  | Phone/browser back button after opening a course, a search and a document list. | Goes where you expect.                                             |        |       |
| G7  | Open the site in a second browser (Safari + Chrome, or a private window).       | Looks and works the same.                                          |        |       |

---

## 8. Bug report (GitHub issue)

Use the **Bug** template. Title: `[UAT <test ID>][S1/S2/S3] short description`. Fill in:

```
What happened, and what did you expect?
Steps to repeat it:     1. … 2. … 3. …
Device and browser:
Time it happened:       (so we can find it in server logs)
```

Attach the screenshot or video to the issue itself, not a link to a file on your computer.

## 9. Feedback (answer in your own words)

1. Was it clear what the site is for within 10 seconds of opening it?
2. When posting opens, would you trust the "anonymous" promise enough to post an honest review? Why / why not?
3. What did you look for that you couldn't find?
4. What was the most annoying moment?
5. On a scale of 1–5, how likely are you to recommend this to a friend in CPE? ____

## 10. Sign-off (committee use, 26 Dec)

| Area                           | Pass rate | Open S1 | Open S2 | Go / No-go |
| ------------------------------ | --------- | ------- | ------- | ---------- |
| B. Reading                     |           |         |         |            |
| H. Read-only mode              |           |         |         |            |
| F. Documents / Contact / Pages |           |         |         |            |
| G. Phone & feel                |           |         |         |            |

**Launch rule:** launch **read-only** when B, H, F and G have **no open S1 or S2**. S3 issues may ship and go on the backlog. An S2 may ship only with a written waiver below saying why and when it will be fixed.

Waived S2s: ______________________________________________

Posting, reporting and moderation (sign-in, writing, reporting and moderator tests) get their own UAT before `READ_ONLY` is turned off.

Decision: ☐ Read-only launch ☐ Not yet Date: ____ / ____ / 2026 Signed: ______________________
