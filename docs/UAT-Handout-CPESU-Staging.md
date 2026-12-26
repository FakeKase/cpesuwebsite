# CPESU Website — User Acceptance Test (UAT), full launch

**Site under test:** https://stingage.cpesu.com (staging, with posting and reporting **on**)
**Build:** `main` at `ee49a6f` or later (includes the fixes from #56)
**Test window:** 24 / 12 / 2026 → 25 / 12 / 2026. Go / no-go: **26 Dec**
**Tester name:** ______________________ **Role:** ☐ Student ☐ Moderator ☐ Key holder
**Device / OS:** ______________________ **Browser (+ version):** ______________________

---

## What this is

The CPE Student Union is launching cpesu.com, built around **course reviews**. Students will be able to read, write and report reviews from launch day.

You are not testing code. You are checking: **"Can I do what I came here to do, and does it feel right?"**

## Who does what

| Who                    | Sections         | When                         |
| ---------------------- | ---------------- | ---------------------------- |
| Students (2–3)         | A, B, C, D, F, G | by 25 Dec                    |
| Moderator / key holder | E                | after the students finish D  |
| Developer              | pre-flight, H    | pre-flight first, H **last** |

## Before you start

1. Use **your phone first**, then repeat the key flows on a laptop if you can.
2. Have your **KMUTT Microsoft account** ready. Test A3 also needs a non-KMUTT account.
3. **Start every review you write with `[UAT]`** so it can be found and removed. Do not write real names or phone numbers.
4. **Report only `[UAT]` reviews written by another tester.** One report hides a review from everyone, so reporting a real or Padlet review breaks other people's tests.
5. The **Contact form sends a real email** to the union inbox. Start the message with `[UAT]`.

### Pre-flight (developer, before handing this out)

- [x] The staging deploy of `ee49a6f` succeeded (checked 24 Dec 16:31).
- [x] `https://stingage.cpesu.com/api/me` shows `"available":true` and **no** `"readOnly"`. (checked 24 Dec 16:31)
- [ ] You have signed in on staging once with a KMUTT account.
- [ ] The app's startup log shows `Moderators: N, key holders: N.` with N of 1 or more. With no key holder, mark E8 and E9 N/A.
- [ ] The startup log shows `Contact form is on.`
- [ ] One tester is named for F9, and you can check the union inbox.

## How to record results

Mark each test **P** (pass), **F** (fail), **B** (blocked) or **N/A**, and add a note when it isn't P. For every **F**, open a GitHub issue with the **Bug** template (at the end). No GitHub account? Send the details and screenshot to ______________________.

| Level          | Meaning                                                                              |
| -------------- | ------------------------------------------------------------------------------------ |
| **S1 Blocker** | Can't complete a core flow, data leak (a reviewer's name shows), or the site is down |
| **S2 Major**   | Works, but with a serious problem or confusing dead end                              |
| **S3 Minor**   | Wrong wording, small layout glitch, cosmetic                                         |

---

## A. Sign-in

| ID  | Steps                                                                                                                        | Expected                                                                                                                                                                                                                              | Result | Notes |
| --- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| A1  | Signed out, open `/reviews`.                                                                                                 | An **เข้าสู่ระบบ** button is in the top bar.                                                                                                                                                                                             |        |       |
| A2  | Tap **เข้าสู่ระบบ**.                                                                                                            | One sheet opens with **เข้าสู่ระบบด้วย Microsoft** and the KMUTT hint (`@mail.kmutt.ac.th`).                                                                                                                                              |        |       |
| A3  | Sign in with a **non-KMUTT** account. Also open `/reviews?signin=not-kmutt` directly.                                        | Microsoft stops personal accounts at `AADSTS50020` (single-tenant Entra) with no site session. Opening `?signin=not-kmutt` (the invited-guest path) shows "ใช้ได้เฉพาะบัญชี KMUTT" with **เลือกบัญชีอื่น**, and `?signin=` leaves the address. |        |       |
| A4  | Sign in with your **KMUTT** account.                                                                                         | You return to the page you started from. The button becomes your account menu.                                                                                                                                                        |        |       |
| A5  | Open `/reviews?signin=failed` in a separate signed-out private window (Microsoft's picker has no Cancel button to the site). | "เข้าสู่ระบบไม่สำเร็จ" with **ลองอีกครั้ง**, which starts Microsoft sign-in again, and `?signin=` leaves the address. This keeps the signed-in session from A4 for A6.                                                                        |        |       |
| A6  | Account menu → **ออกจากระบบ**.                                                                                               | The page reloads and you are signed out.                                                                                                                                                                                              |        |       |
| A7  | Sign in, close the browser, come back an hour or more later.                                                                 | Still signed in (sessions last 7 days).                                                                                                                                                                                               |        |       |

## B. Reading reviews

| ID  | Steps                                                                                                            | Expected                                                                                                                                                                         | Result | Notes |
| --- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| B1  | Open `/`.                                                                                                        | Landing page shows three cards: รีวิววิชา, เอกสาร, ติดต่อเรา & ส่งเอกสาร, plus Facebook / Instagram in the footer.                                                                     |        |       |
| B2  | Tap **รีวิววิชา**.                                                                                                  | "วิชานี้ดีมั้ย?" search page with the note "ทุกรีวิวไม่แสดงชื่อผู้เขียน" and a link to the review rules.                                                                                        |        |       |
| B3  | Search a course **code** (e.g. `CPE342`).                                                                        | Matching course(s) appear.                                                                                                                                                       |        |       |
| B4  | Search a course **English name** (e.g. `Machine Learning`).                                                      | Matching course(s) appear. Typing a nonsense word shows a "not found" message, no error. (Course names are English only for now, so Thai searches are expected to find nothing.) |        |       |
| B5  | Tap **ดูวิชาทั้งหมด →**.                                                                                             | Full course list. Try the filters (category, year, rating). Lecturer and term filters may be greyed out; that's expected for now.                                                |        |       |
| B6  | Open a course page.                                                                                              | Name, code, category, curriculum year and its reviews are shown. Reviews show **no author names**.                                                                               |        |       |
| B7  | Find a review imported from Padlet.                                                                              | It is marked "จาก Padlet" (with year if known).                                                                                                                                  |        |       |
| B8  | Signed out, open a course with **no reviews** (e.g. `/courses/19`).                                              | "ยังไม่มีใครรีวิววิชานี้" with an **เขียนรีวิวแรก** button. The similar courses listed show their curriculum year.                                                                          |        |       |
| B9  | Compare two courses with the **same code but different curriculum year** (e.g. `/courses/60` and `/courses/19`). | They are separate pages, not mixed together.                                                                                                                                     |        |       |

## C. Writing, editing and deleting

| ID  | Steps                                                                                                | Expected                                                                                                                                        | Result | Notes |
| --- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| C1  | Signed out, open a course and tap **เขียนรีวิว**.                                                       | "เข้าสู่ระบบเพื่อเขียนรีวิว". No form.                                                                                                                  |        |       |
| C2  | Signed in, tap **เขียนรีวิว** on a course.                                                              | Lecturer (optional), **เทอมที่เรียน** already set to the current term (1/2569), stars under **วิชานี้ดีแค่ไหน?**, and one review box with grey prompts. |        |       |
| C3  | Tap **โพสต์รีวิว** without choosing stars or writing anything.                                          | "กรุณาให้คะแนนวิชานี้" and "กรุณาเขียนรีวิว". Nothing is posted.                                                                                         |        |       |
| C4  | Paste more than 5,000 characters and post.                                                           | "รีวิวยาวเกินไป กรุณาย่อให้ไม่เกิน 5,000 ตัวอักษร". Your text is not lost.                                                                                |        |       |
| C5  | Post a `[UAT]` review with stars.                                                                    | "โพสต์รีวิวของคุณแล้ว". The review appears at once, marked **รีวิวของคุณ** for you.                                                                     |        |       |
| C6  | Ask another tester to look at your review.                                                           | **No name** or account detail anywhere.                                                                                                         |        |       |
| C7  | Read the privacy note on the form.                                                                   | Readers don't see your name; 2 moderators can look only when necessary, and it is logged. Is this clear?                                        |        |       |
| C8  | Account menu → **รีวิวของฉัน**.                                                                         | Your review is listed with its posted date.                                                                                                     |        |       |
| C9  | Edit the review and save.                                                                            | "บันทึกการแก้ไขแล้ว", and the course page shows the change.                                                                                         |        |       |
| C10 | Copy the address of your edit page (`/my-reviews/…/edit`) to another tester, who opens it signed in. | They see "ไม่พบรีวิวนี้" and cannot read or change it.                                                                                               |        |       |
| C11 | Delete the review (**ลบ** → **ลบรีวิว**). Keep at least one other `[UAT]` review for section D.        | "ลบรีวิวแล้ว". It leaves the course page and รีวิวของฉัน.                                                                                             |        |       |
| C12 | With an account that has no reviews, open **รีวิวของฉัน**.                                              | "ยังไม่มีรีวิว" with **ดูวิชาทั้งหมด**.                                                                                                                  |        |       |
| C13 | **One tester only, at the end:** post 11 short `[UAT]` reviews within an hour, then delete them.     | The 11th is refused: "คุณโพสต์รีวิวบ่อยเกินไป กรุณาลองใหม่ภายหลัง".                                                                                      |        |       |

## D. Reporting

| ID  | Steps                                                          | Expected                                                                                                                     | Result | Notes |
| --- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| D1  | Signed out, open `…` on a `[UAT]` review → **รายงานรีวิวนี้**.     | The sign-in sheet opens.                                                                                                     |        |       |
| D2  | Signed in, do the same on **another tester's** `[UAT]` review. | "รายงานรีวิวนี้" with 5 reasons and optional details (up to 500 characters). **ส่งรายงาน** is greyed out until you pick a reason. |        |       |
| D3  | Pick a reason and send.                                        | "ขอบคุณ เราจะตรวจสอบรีวิวนี้". You see "คุณรายงานรีวิวนี้แล้ว"; others no longer see the review.                                        |        |       |
| D4  | Tap **ยกเลิกรายงาน**.                                           | "ยกเลิกรายงานแล้ว". The review is public again.                                                                                |        |       |
| D5  | Report it again. Its author opens **รีวิวของฉัน**.                | The review shows "ซ่อนอยู่ระหว่างตรวจสอบ".                                                                                       |        |       |
| D6  | Look at your **own** review on a course page.                  | No report option on it.                                                                                                      |        |       |

Leave at least **two** reported reviews for the moderator.

## E. Moderators and key holders

| ID  | Steps                                                                                                                               | Expected                                                                                      | Result | Notes |
| --- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------ | ----- |
| E1  | Signed in as a **normal student**, open `/admin`.                                                                                   | "ไม่มีสิทธิ์เข้าถึงหน้านี้". No reports.                                                                |        |       |
| E2  | Signed out, open `/admin`.                                                                                                          | "หน้าผู้ดูแล" with a sign-in button. No reports.                                                  |        |       |
| E3  | Signed in as a **moderator**, open `/admin`.                                                                                        | "รีวิวที่ถูกรายงาน" and "รอตรวจสอบ N", each with its reasons, report count, **กู้คืน** and **ลบรีวิว**. |        |       |
| E4  | Tap **ลบรีวิว** on one.                                                                                                               | "ลบรีวิวออกจากหน้าวิชาแล้ว". Its author sees "ถูกลบโดยผู้ดูแล".                                        |        |       |
| E5  | Tap **กู้คืน** on another.                                                                                                             | "กู้คืนรีวิวแล้ว". It is public again.                                                              |        |       |
| E6  | Report the review restored in E5 from a KMUTT account that did not write it or report it before. The moderator's own account works. | "ส่งรายงานให้ผู้ดูแลตรวจสอบแล้ว". It **stays visible** and returns to the moderator list.           |        |       |
| E7  | As a moderator who is not a key holder, look for **ดูตัวตนผู้เขียน**.                                                                    | Not offered.                                                                                  |        |       |
| E8  | As a **key holder**, tap **ดูตัวตนผู้เขียน** on a `[UAT]` review and try with no reason.                                                 | You cannot continue without a reason.                                                         |        |       |
| E9  | Enter a reason and confirm.                                                                                                         | The view is logged under "ประวัติการเปิดดูตัวตน". The site never asks for the private key.         |        |       |

## F. Documents, Contact, Rules, Privacy and the rest of the site

| ID  | Steps                                                                                                                | Expected                                                                                                      | Result | Notes |
| --- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------ | ----- |
| F1  | Open **เอกสาร**.                                                                                                     | List of forms/guides with category chips and search.                                                          |        |       |
| F2  | Search a document by name; choose a category.                                                                        | List narrows correctly. No match shows "ไม่พบเอกสาร".                                                          |        |       |
| F3  | Tap a document.                                                                                                      | File downloads with its Thai name (note file name and size). If it fails, a clear message appears.            |        |       |
| F4  | Open **ติดต่อเรา**. Submit empty.                                                                                      | "กรุณาใส่อีเมลของคุณ", "กรุณาเลือกเรื่อง" and "กรุณาพิมพ์ข้อความ".                                                        |        |       |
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

## G. Phone, speed and general feel

| ID  | Check                                                                                                                                         | Expected                                                                                                                                                                 | Result | Notes |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ----- |
| G1  | Landing page on a small phone.                                                                                                                | Logo, heading and footer are centred; no sideways scrolling. On screens about 740px tall or more, no up-and-down scrolling either (very narrow 320px phones may scroll). |        |       |
| G2  | Rotate phone to landscape on `/reviews` and a course page.                                                                                    | Still usable; you can read reviews without fighting sticky bars.                                                                                                         |        |       |
| G3  | Page load on **mobile data** (Wi-Fi off).                                                                                                     | Pages feel fast (under ~3 seconds) — note any slow page.                                                                                                                 |        |       |
| G4  | Text size / Thai text rendering.                                                                                                              | No cut-off or overlapping Thai text; tone marks display correctly.                                                                                                       |        |       |
| G5  | Tap targets: back, menu, account button and its menu (signed in), search box, อ่านเพิ่มเติม, filters, category chips, footer links, rating stars. | Easy to tap with a thumb. All course filters are on screen without sideways swiping.                                                                                     |        |       |
| G6  | Phone/browser back button after sign-in, after posting a review, and after opening a course, a search and a document list.                    | Goes where you expect.                                                                                                                                                   |        |       |
| G7  | Open the site in a second browser (Safari + Chrome, or a private window).                                                                     | Looks and works the same.                                                                                                                                                |        |       |

---

## H. Read-only fallback (developer only, **after all student and moderator tests**)

This proves the fallback works. It hides sign-in and posting for everyone while it is on.

| ID  | Steps                                                                                                                                                                             | Expected                                       | Result | Notes |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ------ | ----- |
| H1  | Set `READ_ONLY=1` on the staging app and redeploy. Open `/reviews` on phone and laptop.                                                                                           | No **เข้าสู่ระบบ** button or account menu.        |        |       |
| H2  | Open a course with reviews, then one with none.                                                                                                                                   | No **เขียนรีวิว**, **เขียนรีวิวแรก** or `…` buttons. |        |       |
| H3  | Open `/courses/60/review`, `/reviews/write` and, signed out, `/my-reviews`.                                                                                                       | Each shows "ระบบเขียนรีวิวปิดชั่วคราว".              |        |       |
| H4  | `curl https://stingage.cpesu.com/api/me`                                                                                                                                          | Includes `"readOnly":true`.                    |        |       |
| H5  | `curl -i -X POST https://stingage.cpesu.com/api/reviews -H 'content-type: application/json' -d '{}'`, then `-X PATCH …/api/reviews/<id>` and `-X POST …/api/reviews/<id>/report`. | Each answers **503** `{"error":"read only"}`.  |        |       |
| H6  | **Remove** `READ_ONLY`, redeploy, and check `/api/me`.                                                                                                                            | No `"readOnly"`, and sign-in is back.          |        |       |

## Bug report (GitHub issue)

Title: `[UAT <test ID>][S1/S2/S3] short description`

```
What happened, and what did you expect?
Steps to repeat it:     1. … 2. … 3. …
Device and browser:
Time it happened:       (so we can find it in server logs)
```

Attach the screenshot to the issue. Do **not** include passwords or one-time codes.

## Feedback (answer in your own words)

1. Was it clear what the site is for within 10 seconds of opening it?
2. Would you trust the "anonymous" promise enough to post an honest review? Why / why not?
3. What did you look for that you couldn't find?
4. What was the most annoying moment?
5. On a scale of 1–5, how likely are you to recommend this to a friend in CPE? ____

## Sign-off (committee use, 26 Dec)

| Area                           | Pass rate | Open S1 | Open S2 |
| ------------------------------ | --------- | ------- | ------- |
| A. Sign-in                     |           |         |         |
| B. Reading                     |           |         |         |
| C. Writing                     |           |         |         |
| D. Reporting                   |           |         |         |
| E. Moderation                  |           |         |         |
| F. Documents / Contact / Pages |           |         |         |
| G. Phone & feel                |           |         |         |
| H. Read-only fallback          |           |         |         |

- **Full launch:** A–G have no open S1 or S2. An S2 may ship only with a waiver below. S3 goes on the backlog.
- **Read-only launch:** an S1 is open in A, C, D or E, while B, F and G pass and H passes.
- **Not yet:** an S1 is open in B or F, or H fails when the fallback is needed.

Waived S2s: ______________________________________________

Decision: ☐ Full launch ☐ Read-only launch ☐ Not yet Date: ____ / ____ / 2026 Signed: ______________________
