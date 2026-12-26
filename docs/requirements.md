# Requirements

Version 1 scope, as of 16 December 2026. All items below were confirmed by the product owner (issue #5). Use the IDs in issues and pull requests.

## Course Review

| ID    | Requirement                                                                                                                                           | Status                                                                                                                                    |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| CR-1  | Anyone can read reviews without signing in.                                                                                                           | Confirmed                                                                                                                                 |
| CR-2  | Each course has one page with its name, code, category, year and reviews.                                                                             | Confirmed                                                                                                                                 |
| CR-3  | Courses are identified by code plus curriculum year, because codes get reused. CPE342 was Java Programming on the Padlet and is Machine Learning now. | Confirmed                                                                                                                                 |
| CR-4  | Students can search by course name or code, and filter by category, year, lecturer, semester and rating.                                              | Confirmed                                                                                                                                 |
| CR-5  | A review requires the course, lecturer, semester, an overall rating from 1 to 5, and a comment.                                                       | Confirmed. For now the lecturer is optional, because no course has a lecturer list yet (#15). Require it again once the lists are loaded. |
| CR-6  | The comment box shows prompts for workload, exams, project and tips. They are grey hints in one text box.                                             | Confirmed                                                                                                                                 |
| CR-7  | Only people signed in with a KMUTT Microsoft account can post or report.                                                                              | Confirmed                                                                                                                                 |
| CR-8  | The public never sees who wrote a review.                                                                                                             | Confirmed                                                                                                                                 |
| CR-9  | Reviews appear immediately after posting.                                                                                                             | Confirmed                                                                                                                                 |
| CR-10 | Authors can edit or delete their own reviews from a My reviews page after signing in. Replaces the private link.                                      | Confirmed                                                                                                                                 |

## Imported Padlet reviews

| ID   | Requirement                                                                      | Status    |
| ---- | -------------------------------------------------------------------------------- | --------- |
| IM-1 | Existing reviews are imported from the Padlet board. The board owner has agreed. | Confirmed |
| IM-2 | Reviewer names are removed, and outdated or risky posts are skipped.             | Confirmed |
| IM-3 | Each imported review is labelled "from Padlet" with its year.                    | Confirmed |

## Moderation and privacy

| ID   | Requirement                                                                                                                                                                                                                                                                                           | Status    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| MP-1 | One report hides a review until a moderator decides.                                                                                                                                                                                                                                                  | Confirmed |
| MP-2 | A report must include a reason.                                                                                                                                                                                                                                                                       | Confirmed |
| MP-4 | 3–4 moderators can restore or remove reviews.                                                                                                                                                                                                                                                         | Confirmed |
| MP-5 | Only the 2 key holders can see who wrote a review. Each time needs a written reason and is logged. An author sees only their own reviews. Someone with both the database and the server secret, such as whoever runs the server, could also link reviews to accounts, and the privacy notice says so. | Confirmed |
| MP-6 | The site has review rules and a privacy notice. Lecturers use the Contact form. The rules page promises a reply within 3 days.                                                                                                                                                                        | Confirmed |
| MP-7 | Reviewer identities are stored encrypted. The 2 key holders keep the key off the server. A review is linked to its author's account so My reviews works; see docs/tech-stack.md.                                                                                                                      | Confirmed |
| MP-8 | Moderators handle reports on an admin page.                                                                                                                                                                                                                                                           | Confirmed |

## Documents

| ID   | Requirement                                                                                                                                                 | Status    |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| DO-1 | A public list of student forms and guides, with search and categories. Tapping a document downloads it.                                                     | Confirmed |
| DO-2 | Files are kept in the repo (`/documents`) and served by the site as downloads. The president updates them through GitHub until an admin upload page exists. | Confirmed |

## Contact us

| ID   | Requirement                                                                                                                                                                                                                                                                                        | Status    |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| CO-1 | The form sends an email to the union inbox.                                                                                                                                                                                                                                                        | Confirmed |
| CO-2 | The student's email is set as the reply address.                                                                                                                                                                                                                                                   | Confirmed |
| CO-3 | The form has basic spam protection.                                                                                                                                                                                                                                                                | Confirmed |
| CO-4 | The ส่งเอกสาร topic requires at least one attachment. Attachments are optional for all other topics. Accepted files are PDF, JPG or PNG, up to 3 files and 10 MB in total. They are sent with the email and not stored on the server. It is part of v1, but the contact form can launch without it. | Confirmed |

## Homepage, Shop and whole site

| ID   | Requirement                                                                                                                                                                                       | Status    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| WS-1 | The landing page at cpesu.com links to Course Review, Documents, Contact us and ช่องทางติดตาม, a page with Facebook and Instagram. Both are also in the footer. Shop is in the menu on inner pages. | Confirmed |
| WS-2 | Shop links to the existing store at shop.cpesu.com.                                                                                                                                               | Confirmed |
| WS-3 | The site counts unique visitors, so the success measure can be checked. It uses a self-hosted tool without cookies.                                                                               | Confirmed |
| WS-4 | The site works well on phones.                                                                                                                                                                    | Confirmed |
| WS-5 | It runs on the server the union already has access to, not on anyone's personal account.                                                                                                          | Confirmed |
| WS-6 | The next committee can run it from a written handover guide.                                                                                                                                      | Confirmed |
| WS-7 | The database is backed up nightly, encrypted, and copied off the server.                                                                                                                          | Confirmed |

## Read-only fallback

If posting or moderation isn't ready on 26 December 2026, version 1 launches with course pages, search, imported reviews, Documents and Contact us. The login button, avatar and report links are hidden, except on `/admin`, where moderators can still sign in to clear reports made before the switch. Posting opens once sign-in, reporting and moderation work.

## Later

- Filters for workload and assessment type
- Discord alert to moderators for each report (was MP-3)
- Shop rebuild with PromptPay QR and slip upload

## Out of scope

- Union budgets and meeting minutes
- A private union archive
- Status tracking for contact messages
- Automatic payment slip checking
- A payment gateway
