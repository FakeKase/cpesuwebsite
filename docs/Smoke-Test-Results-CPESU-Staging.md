# CPESU Website — Pre-UAT Smoke Test Results (Staging)

> [!NOTE]
> This is an **automated smoke test**, not the UAT. An automated browser ran it, not a student on a real phone, and it couldn't sign in. The real UAT runs 23–25 Dec with 3–5 students using the read-only [UAT handout](UAT-Handout-CPESU-Staging.md). Test IDs below follow the original 19 Dec handout, which had sections A–G; the handout has since been rewritten for the read-only launch.
>
> The screenshot names below (e.g. `f13_404.png`) are the smoke-test captures. They were never shared, so they are listed by name only. Screenshots for the bugs belong on their GitHub issues.

**Site under test:** https://stingage.cpesu.com (staging)
**Source handout:** original 19 Dec version of [UAT-Handout-CPESU-Staging.md](UAT-Handout-CPESU-Staging.md)
**Test date:** 21 Dec 2026
**Role:** Student
**Device / OS / Browser:** macOS (automated) / Google Chrome for Testing (`chromium-1248`) — viewports tested: `1280x800`, `390x844`, `360x640`, `844x390`
**Console errors / Failed HTTP requests (≥ 400):** `0` / `0`

> [!IMPORTANT]
> Automated testing cannot sign in with Microsoft OAuth (no KMUTT/personal credentials) and did not send a real email on Contact form `F9`. Those tests are marked **B (Blocked)** for manual follow-up. Per handout instructions, `E3–E8` are **N/A** for the Student role.

---

## Summary Table (Sign-off View)

| Area                           | Pass (P) | Fail (F) | Blocked (B) |  N/A  | Open S1 | Open S2 | Open S3 |
| ------------------------------ | :------: | :------: | :---------: | :---: | :-----: | :-----: | :-----: |
| A. Sign-in                     |    3     |    0     |      5      |   0   |    0    |    0    |    0    |
| B. Reading                     |    8     |    1     |      0      |   0   |    0    |    0    |    0    |
| C. Writing                     |    1     |    0     |     11      |   0   |    0    |    0    |    0    |
| D. Reporting                   |    1     |    0     |      5      |   0   |    0    |    0    |    0    |
| E. Moderation                  |    1     |    0     |      1      |   6   |    0    |    0    |    0    |
| F. Documents / Contact / Pages |    12    |    1     |      1      |   0   |    0    |    0    |    1    |
| G. Phone & feel                |    4     |    2     |      1      |   0   |    0    |    0    |    2    |
| **Total**                      |  **30**  |  **4**   |   **24**    | **6** |  **0**  |  **0**  |  **3**  |

_Corrected 21 Dec: the G row first read 3 P / 2 B, but the detail table marks G2, G3, G4 and G6 as P and only G7 as B. G3 and G6 still need checking on a real phone, which the new handout covers. Bug #1 (B4) was first logged as S2 and has been reclassified as not a bug, so it no longer counts as an open S2._

**Read-only launch readiness note:** No **S1** or **S2** found in **B**, **F** or **G**. **B4** failed only because the handout expected Thai names that the course catalog doesn't have (see Bug #1). There are three **S3** items (`F13`, `G1`, `G5`) plus the minor notes below. All three are fixed on branch `uat-read-only`, which needs deploying to staging before the real UAT.

---

## 4. A. Sign-in (KMUTT Microsoft)

| ID  | Result | Notes                                                                                                                                                                                                           |
| --- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1  | **P**  | Orange `เข้าสู่ระบบ` button visible in top nav on `/reviews` (desktop and mobile).                                                                                                                                 |
| A2  | **P**  | Tapping `เข้าสู่ระบบ` opens one visible sheet: "ใช้บัญชี KMUTT ของคุณเพื่อเขียนรีวิว" with `เข้าสู่ระบบด้วย Microsoft` (`a2_signin_sheet_desktop.png`). (A second hidden `[role]` drawer element exists with `visible: false`.) |
| A3  | **B**  | Requires real non-KMUTT Microsoft account login.                                                                                                                                                                |
| A4  | **B**  | Requires real KMUTT Microsoft account login.                                                                                                                                                                    |
| A5  | **B**  | Requires interactive Microsoft OAuth cancellation flow.                                                                                                                                                         |
| A6  | **B**  | Requires signed-in session.                                                                                                                                                                                     |
| A7  | **B**  | Requires signed-in session and ≥ 1 hour wait.                                                                                                                                                                   |
| A8  | **P**  | On `390x844` mobile, `เข้าสู่ระบบ` button is directly visible in the header next to the menu button (`a8_reviews_mobile.png`), sized `111x44` px.                                                                  |

## 5. B. Reading reviews (no sign-in needed)

| ID  | Result | Notes                                                                                                                                                                                                                                                                                                                                                   |
| --- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B1  | **P**  | `/` displays `รีวิววิชา`, `เอกสาร`, `ติดต่อเรา & ส่งเอกสาร`, plus `Facebook`, `Instagram`, and `นโยบายความเป็นส่วนตัว` in footer (`b1_landing_desktop.png`).                                                                                                                                                                                                     |
| B2  | **P**  | `/reviews` shows "วิชานี้ดีมั้ย?", "ทุกรีวิวไม่แสดงชื่อผู้เขียน", and link to `/rules` (`อ่านกฎการรีวิว`).                                                                                                                                                                                                                                                                |
| B3  | **P**  | Searching `CPE342` navigates to `/reviews/all?q=CPE342` and shows 3 distinct courses: `CPE342 Computer Networks` (`/courses/110`), `CPE342 Machine Learning` หลักสูตร 2566 (`/courses/60`), `CPE342 Machine Learning` หลักสูตรเดิม (`/courses/19`).                                                                                                          |
| B4  | **F**  | **English & nonsense search work** (`Machine Learning` → 4 matches; `zzzznotacourse999` → "ไม่พบวิชา “zzzznotacourse999”"). **Thai search fails** (`คอมพิวเตอร์` → 0 matches) because **0 of 146 courses have Thai titles** in the catalog. See Bug #1, which has been reclassified: the handout's expectation was wrong, and the site is working as built. |
| B5  | **P**  | `/reviews/all` lists all 146 courses. Category (`วิชาบังคับ` → 65), Year (`ปี 3` → 94), and Rating (`★ 4 ขึ้นไป` → "ไม่พบวิชาที่ตรงกับตัวกรอง") work. Note: `อาจารย์` and `เทอม` dropdowns are `disabled` with 1 placeholder option each (expected while only Padlet reviews exist).                                                                                 |
| B6  | **P**  | `/courses/60` displays code, name, category, curriculum year (`หลักสูตร 2566`), and 3 reviews with no author names (`b6_course60.png`). Note: two hidden delete-modal buttons (`ยกเลิก`, `ลบรีวิว`, `0x0` px) exist in DOM while signed out.                                                                                                                 |
| B7  | **P**  | Padlet reviews on `/courses/1` and `/courses/60` show `จาก Padlet · 2565`, `จาก Padlet · 2564`, `จาก Padlet · 2566`, `จาก Padlet · 2563` plus former code (`เดิม CPE378`) where applicable.                                                                                                                                                              |
| B8  | **P**  | `/courses/19` shows friendly empty state: "ยังไม่มีใครรีวิววิชานี้ / เคยเรียนแล้ว? เขียนสั้น ๆ 2–3 บรรทัด ก็ช่วยรุ่นน้องได้" and `เขียนรีวิวแรก` (`b8_course19_empty.png`). Minor UX note: sidebar "วิชาใกล้เคียงที่มีรีวิวแล้ว" lists CPE121/CPE100/CPE232 rather than `CPE342 Machine Learning (หลักสูตร 2566)` which has 3 reviews.                                                    |
| B9  | **P**  | `/courses/60` (CPE342 ML, หลักสูตร 2566, 3 reviews), `/courses/19` (CPE342 ML, หลักสูตร 2564, 0 reviews), and `/courses/110` (CPE342 Computer Networks, หลักสูตร 2569, 0 reviews) are separate pages.                                                                                                                                                         |

## 6. C. Writing, editing and deleting your own review

| ID     | Result | Notes                                                                                                                                      |
| ------ | :----: | ------------------------------------------------------------------------------------------------------------------------------------------ |
| C1     | **P**  | Signed out, clicking `เขียนรีวิว` goes to `/courses/60/review` showing "เข้าสู่ระบบเพื่อเขียนรีวิว" and `เข้าสู่ระบบ` button (`c1_write_signedout.png`). |
| C2–C12 | **B**  | Requires signed-in KMUTT account.                                                                                                          |

## 7. D. Reporting a review

| ID    | Result | Notes                                                                                                                                                                                                                                                |
| ----- | :----: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1    | **P**  | Signed out, clicking `ตัวเลือกเพิ่มเติม` (`...`) → `รายงาน` opens sign-in sheet with "ใช้บัญชี KMUTT ของคุณเพื่อรายงานรีวิว". (Minor wording difference vs handout's "กรุณาเข้าสู่ระบบด้วยบัญชี KMUTT ก่อนรายงานรีวิว". **Fixed:** the app now uses the handout's wording.) |
| D2–D6 | **B**  | Requires signed-in KMUTT account.                                                                                                                                                                                                                    |

## 8. E. Moderators and key holders

| ID    | Result  | Notes                                                                                                                            |
| ----- | :-----: | -------------------------------------------------------------------------------------------------------------------------------- |
| E1    |  **B**  | Requires signed-in normal student KMUTT account.                                                                                 |
| E2    |  **P**  | Signed out, `/admin` shows "หน้าผู้ดูแล — เข้าสู่ระบบด้วยบัญชี KMUTT ที่มีสิทธิ์ผู้ดูแลเพื่อดูรีวิวที่ถูกรายงาน" and no reports (`e2_admin_signedout.png`). |
| E3–E8 | **N/A** | Skipped per Student role instructions.                                                                                           |

## 9. F. Documents, Contact, Rules, Privacy and rest of site

| ID  | Result | Notes                                                                                                                                                                                                                                                                             |
| --- | :----: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **P**  | `/documents` shows 6 forms (PDF + Word pairs), category chips (`ทั้งหมด`, `แบบหนังสือ`, `ยืมพัสดุ-อุปกรณ์`), and search input (`f1_documents.png`).                                                                                                                                        |
| F2  | **P**  | Searching `zzzznodoc999` shows `ไม่พบเอกสารที่ตรงกับ “zzzznodoc999”`.                                                                                                                                                                                                                 |
| F3  | **P**  | Downloads return HTTP `200`: `general-request.pdf` (`191,534` B ≈ `187 KB`), `general-request.docx` (`3,403,969` B ≈ `3.2 MB`). Note: legacy `Content-Disposition` ASCII fallback is `filename="????????????.pdf"` while `filename*=UTF-8''...` properly carries `คำร้องทั่วไป.pdf`. |
| F4  | **P**  | Empty submit displays errors for email (`กรุณาใส่อีเมลของคุณ`), topic (`กรุณาเลือกหัวข้อ`), and message (`กรุณาพิมพ์ข้อความ`). Honeypot `input[name="website"]` is positioned off-screen (`x: -10000`, `tabIndex: -1`); minor a11y note: parent lacks `aria-hidden="true"`.                   |
| F5  | **P**  | Entering `abc` shows `รูปแบบอีเมลไม่ถูกต้อง เช่น name.sur@mail.kmutt.ac.th`.                                                                                                                                                                                                            |
| F6  | **P**  | Entering `test@gmail.com` shows soft note `อีเมลนี้ไม่ใช่อีเมล KMUTT แต่ยังส่งได้ตามปกติ`.                                                                                                                                                                                                   |
| F7  | **P**  | Selecting `ส่งเอกสาร` with no attachment shows `กรุณาแนบไฟล์อย่างน้อย 1 ไฟล์`.                                                                                                                                                                                                          |
| F8  | **P**  | `.docx` → `แนบได้เฉพาะไฟล์ PDF, JPG หรือ PNG`; 4 PDFs → `แนบได้สูงสุด 3 ไฟล์`; 11 MB PDF → `ไฟล์รวมกันต้องไม่เกิน 10 MB`.                                                                                                                                                                     |
| F9  | **B**  | Not sent automatically to avoid emailing the real union inbox. Send one `[UAT]` message manually to confirm delivery and `reply-to`.                                                                                                                                              |
| F10 | **P**  | `/rules` and `/privacy` both load cleanly with zero horizontal overflow at `390x844`. Privacy notice covers whole site (Umami analytics, sign-in cookies, contact form, reviews, Padlet).                                                                                         |
| F11 | **P**  | `/rules` has two links to `/contact` (`ติดต่อเรา`, `ไปที่หน้าติดต่อเรา →`).                                                                                                                                                                                                              |
| F12 | **P**  | `ร้านค้า` points to `https://shop.cpesu.com` (HTTP/2 `200`).                                                                                                                                                                                                                        |
| F13 | **F**  | `/xyz` shows "ไม่พบหน้านี้ / ลิงก์อาจไม่ถูกต้อง" with **no visible back button/link, nav menu, or footer** — only the clickable logo image (`f13_404.png`). See Bug #2.                                                                                                                    |
| F14 | **P**  | Footer links open `_blank` to `https://facebook.com/student.cpe.kmutt` (301 → `www.facebook.com/...`) and `https://instagram.com/cpe_studentunion` (301 → `www.instagram.com/...`).                                                                                               |

## 10. G. Phone, speed and general feel

| ID  | Result | Notes                                                                                                                                                                                                                                                                               |
| --- | :----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1  | **F**  | On `360x640` small phone landing page (`g1_landing_360.png`), no horizontal overflow (`scrollWidth: 360`), heading and footer are centered, **but the SU logo is pushed off-center** next to `เข้าสู่ระบบ`. See Bug #3.                                                                |
| G2  | **P**  | Landscape `844x390` has no horizontal overflow on `/reviews` (`g2_reviews_landscape.png`) or `/courses/60` (`g2_course_landscape.png`). Minor note: sticky top header + bottom `เขียนรีวิว` bar leave little vertical viewport (~1.5 lines of review text) on `/courses/60` landscape. |
| G3  | **P**  | Fast on desktop broadband (TTFB `18–34 ms`; full load `28–564 ms`). Re-verify on cellular mobile data manually.                                                                                                                                                                     |
| G4  | **P**  | `Prompt` webfont loads weights `400, 500, 600, 700`. Thai text and tone marks render cleanly with no clipping/overlap in captured screenshots.                                                                                                                                      |
| G5  | **F**  | Several mobile (`390x844`) tap targets are under 44×44 px: `กลับ` (`22x22`), `ค้นหาวิชาอื่น` input height (`26`), `เมนู` (`32x32`), `ตัวเลือกเพิ่มเติม` (`32x32`), `อ่านเพิ่มเติม` (`81x27`). See Bug #4.                                                                                          |
| G6  | **P**  | In-app back button (`ผลการค้นหา`) from `/courses/60` returns to `/reviews/all?q=CPE342` preserving search query. (Re-verify browser back after sign-in and posting manually.)                                                                                                        |
| G7  | **B**  | Tested Chromium only; Safari / private window check pending manual run.                                                                                                                                                                                                             |

---

## Performance Timings (ms)

| Page           | TTFB | DOMContentLoaded | Load |
| -------------- | :--: | :--------------: | :--: |
| `/reviews`     |  34  |       460        | 564  |
| `/reviews/all` |  23  |        29        |  30  |
| `/courses/60`  |  29  |        35        |  35  |
| `/documents`   |  18  |        39        |  40  |
| `/rules`       |  24  |        40        |  40  |
| `/privacy`     |  21  |        27        |  28  |
| `/contact`     |  22  |        28        |  29  |

---

## 11. Bug Reports

> [!NOTE]
> **Status of the bugs below.** Bug #1 is **not a bug**: the course catalog (`data/courses.json`) and the database schema hold English names only, so the handout's B4 expectation was wrong. B4 now says "code or English name", and Thai course names are a post-launch feature. Bugs #2–#4 are **fixed** on branch `uat-read-only`. #2: the 404 page has a "กลับหน้าแรก" button and the footer. #3: the logo is centred with space between it and the sign-in button. #4: the listed tap targets are now at least 44px, and their layout is unchanged.
>
> GitHub issues: Bug #2 — ____ · Bug #3 — ____ · Bug #4 — ____ · Thai course names (feature) — ____

### Bug #1 — Course catalog has no Thai names; Thai search returns 0 results (not a bug)

```
ID of test:            B4
Severity:              S2 → reclassified: not a bug (handout expectation)
Device / OS / Browser: macOS / Chrome for Testing (chromium-1248), 1280x800
What I did:            1. Open /reviews
                       2. Type "คอมพิวเตอร์" and submit search
What I expected:       Matching course(s) appear when searching Thai or English name.
What happened:         "ไม่พบวิชา “คอมพิวเตอร์”" — 0 of 146 courses in /reviews/all contain Thai course titles.
Screenshot / video:    (see /reviews/all?q=%E0%B8%84%E0%B8%AD%E0%B8%A1%E0%B8%9E%E0%B8%B4%E0%B8%A7%E0%B9%80%E0%B8%95%E0%B8%AD%E0%B8%A3%E0%B9%8C)
Time it happened:      2026-12-21 ~13:47 ICT
```

### Bug #2 — 404 page has no visible link/button back home

```
ID of test:            F13
Severity:              S3
Device / OS / Browser: macOS / Chrome for Testing (chromium-1248), 1280x800
What I did:            1. Open https://stingage.cpesu.com/xyz
What I expected:       "ไม่พบหน้านี้" page with a clear way back (link/button or nav).
What happened:         Shows "ไม่พบหน้านี้ / ลิงก์อาจไม่ถูกต้อง" with no nav, footer, or explicit back link; only the logo image links to /.
Screenshot / video:    f13_404.png (attach to the GitHub issue)
Time it happened:      2026-12-21 ~13:40 ICT
```

### Bug #3 — SU logo not centered on small phone landing page

```
ID of test:            G1
Severity:              S3
Device / OS / Browser: macOS / Chrome for Testing (chromium-1248), 360x640 mobile
What I did:            1. Open https://stingage.cpesu.com/ at 360x640 viewport
What I expected:       Logo, heading and footer are centred; no sideways scrolling.
What happened:         Heading and footer are centred with no overflow, but the SU logo is shifted slightly right/off-center beside the "เข้าสู่ระบบ" button.
Screenshot / video:    g1_landing_360.png (attach to the GitHub issue)
Time it happened:      2026-12-21 ~13:40 ICT
```

### Bug #4 — Several mobile tap targets are smaller than 44×44 px

```
ID of test:            G5
Severity:              S3
Device / OS / Browser: macOS / Chrome for Testing (chromium-1248), 390x844 mobile
What I did:            1. Open /reviews and /courses/60 at 390x844 viewport
                       2. Measure interactive element bounding boxes
What I expected:       Buttons and controls comfortable to tap with a thumb (≥ ~44px).
What happened:         Small hitboxes: "กลับ" (22x22), "ค้นหาวิชาอื่น" input height (26px), mobile "เมนู" (32x32), "ตัวเลือกเพิ่มเติม" (32x32), "อ่านเพิ่มเติม" (81x27).
Screenshot / video:    a8_reviews_mobile.png (attach to the GitHub issue)
Time it happened:      2026-12-21 ~13:47 ICT
```

### Additional Polish / Non-blocking Observations

Fixed on `uat-read-only`: empty-state recommendations (the same course in another curriculum now comes first), recent searches (only searches that find a course are saved), the ASCII file-name fallback (now the file's own name, e.g. `general-request.pdf`) and the D1 wording. The honeypot item was a **false finding**: the wrapper already has `aria-hidden="true"` (`client/src/pages/Contact.jsx`). The logo background and landscape space are not scheduled yet. In read-only mode the bottom `เขียนรีวิว` bar is hidden, which frees up some of that landscape space.

- **Logo asset artifact:** Slight white rectangular background box visible behind the penguin icon on top-left logo in `f13_404.png` (slightly gray page background makes it visible).
- **Empty-state recommendations (B8):** `CPE342 Machine Learning (2564)` suggests globally most-reviewed courses (`CPE121`, `CPE100`, `CPE232`) instead of `CPE342 Machine Learning (2566)` (3 reviews).
- **Recent searches (`g2_reviews_landscape.png`):** Zero-result/nonsense queries (`zzzznotacourse999`) are saved to `ค้นหาล่าสุด`.
- **Documents ASCII fallback (F3):** `Content-Disposition` uses `filename="????????????.pdf"` alongside valid `filename*=UTF-8''...`.
- **Contact honeypot a11y (F4):** Off-screen `website` input wrapper lacks `aria-hidden="true"`.
- **D1 copy mismatch (fixed):** Sheet said "ใช้บัญชี KMUTT ของคุณเพื่อรายงานรีวิว" vs handout's "กรุณาเข้าสู่ระบบด้วยบัญชี KMUTT ก่อนรายงานรีวิว". The app now uses the handout's wording.
- **Landscape vertical space (G2):** On `844x390` `/courses/60`, sticky top search bar + bottom `เขียนรีวิว` bar leave ~1.5 lines of review text visible before scrolling.

---

## Remaining Manual Tests

The 26 Dec launch is **read-only**, so the real UAT ([handout](UAT-Handout-CPESU-Staging.md)) covers B, F and G again on real phones, plus a new section H that checks read-only mode. It also picks up F9, G3, G6, G7 and the student `/admin` check (formerly E1, now H7). Items 1–3 below wait for a separate UAT before posting opens.

1. **Auth (`A3–A7`):** Test non-KMUTT rejection + `?signin=` cleanup, KMUTT sign-in return URL, cancel flow, sign-out, and ≥ 1h session persistence.
2. **Writing / editing / deleting (`C2–C12`):** Full CRUD, validation, >5,000-char test, rate limit, and cross-user isolation.
3. **Reporting (`D2–D6`):** Reason required, hide immediately, author status "ซ่อนอยู่ระหว่างตรวจสอบ", rate limit.
4. **Student admin guard (`E1`):** Signed in as normal student, visit `/admin` → expect "ไม่มีสิทธิ์เข้าถึงหน้านี้".
5. **Contact live send (`F9`):** Send one `[UAT]` email and verify union inbox receives it with `reply-to`.
6. **Real phone / Safari / cellular (`G3`, `G6`, `G7`):** Verify real mobile data load time, back button after sign-in/posting, and Safari rendering.
