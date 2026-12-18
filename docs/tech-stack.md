# Tech stack

**Status: confirmed.** The developers confirmed the proposal as written on 16 December 2026 (issue #1).

## The stack

| Part       | Choice                                                                                        | Why                                                     |
| ---------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| Frontend   | React + Vite                                                                                  | Already used on an earlier project, so no learning time |
| Backend    | Express, which also serves the built React app                                                | One thing to deploy                                     |
| Database   | PostgreSQL + Prisma                                                                           | Already used on an earlier project                      |
| Hosting    | The server the union already has access to, run with Docker Compose                           | Always awake, and one command to start                  |
| Sign-in    | Microsoft, KMUTT accounts only. Email codes as the backup                                     | CR-7                                                    |
| Moderation | A small admin page. A Discord alert for each report comes later                               | Easy to hand over                                       |
| Backups    | Nightly, encrypted, copied off the server, deleted after 30 days (the privacy notice says so) | A disk failure can't lose every review                  |

## How anonymity works

1. When a student posts, the server encrypts their identity with a **public key** and stores only the encrypted text.
2. The matching **private key** is never on the server, in this repo or in a backup. Two people hold it.
3. Unmasking a reviewer needs that key and a written reason, and each time is logged.
4. Authors edit or delete a review from a **My reviews** page after signing in. There is no private edit link. To list a student's reviews without the private key, the server stores a keyed hash of the account ID (`author_ref`) next to each review.

5. After sign-in, the student's email is kept in a cookie on their own device, to pre-fill the contact form. The browser sends it to `/api/me` only, so it never travels with a review. The server doesn't store it. The privacy notice must say so.

Watch out for:

- Logs, error reports and timestamps can also reveal an author. Don't log the signed-in account next to a review.
- `author_ref` links accounts to reviews in the database. Anyone with the database and the server secret could rebuild that link, which is weaker than "only 2 people". The product owner accepted this trade-off (MP-5, MP-7) on 16 December (#5). The privacy notice must say so. Keep the secret out of the repo and out of backups.
- The site can't stop one person from reviewing the same course twice. Moderators watch for it.
- If both key holders lose the key, no reviewer can ever be unmasked. Agree on how it's stored and handed over.

### How it's built (#15)

- `server/src/identity.js` encrypts `{tid, oid}` from the sign-in session with RSA-OAEP (SHA-256) and the 3072-bit public key in `REVIEW_PUBLIC_KEY`. Each encryption is random, so two reviews by one person don't share any encrypted text.
- `author_ref` (`authorRef` in Prisma) is an HMAC-SHA256 of the same ids, keyed with `AUTHOR_REF_SECRET`.
- `node server/scripts/make-review-keys.js <folder>` makes both. It writes the private key to that folder only, and prints the two `.env` lines. Run it once for the real site, on a key holder's computer, with the folder on a USB drive. Git ignores `*.pem`.
- Without both settings the server still runs, but posting answers 503.
- `server/src/reviews.js` names the fields every answer returns, so `authorEncrypted` and `authorRef` never leave the server. Someone else's review answers 404, the same as one that doesn't exist. Errors log their code only.
- `postedOn` is the date in Thailand, with no time of day.
- Deleting a review that's visible erases it. A hidden or removed one is kept for the moderators with `authorDeleted` set, and never shows again. #16 should also keep a review that was reported once, then restored.
- Editing can't change the course, and doesn't unhide a hidden review. A review a moderator removed can't be edited.
- Posting is limited to 10 reviews an hour per account. A post is counted before anything is awaited, so posts sent at the same time can't get past the limit, and a refused post is given back. The count lives in memory and resets when the server restarts.
- The course page (#9) and the write form share `GET /api/courses/:id` in `server/src/courses.js`. Its `courseLecturers` lists every lecturer listed for the course (for the form), and `lecturers` lists only those with a review (for the filter).

## Documents

- PDFs live in `/documents` in the repo. A list file (`documents.json`) holds each one's Thai title, category and file name. The server reads the size from the file.
- Express serves each file as a download (`Content-Disposition: attachment`). A missing file returns an error the page shows as a toast.
- The Google Drive folders on the current site belong to one student's account. Copy the files out before that account is closed.
- Adding or replacing a file means a commit. A later admin upload page (moderators only) can replace that.

## Contact form

- `POST /api/contact` sends one email to the union inbox with Nodemailer over SMTP. Reply-To is the student's address, so pressing Reply answers them.
- Settings live in `.env` (see `.env.example`): `CONTACT_TO`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `CONTACT_FROM` if the sender differs. Without `SMTP_HOST` and `CONTACT_TO` the form says it isn't ready and sends nothing.
- Spam protection: a hidden field only bots fill in, at least 3 seconds spent on the form (timed by the page itself, so a wrong device clock doesn't matter), and at most 5 messages per IP address per hour. The limit is counted when a request arrives, before the upload is read, and given back only if the union's mail side fails.
- Behind a reverse proxy, set `TRUST_PROXY=1`, or every visitor shares one limit. nginx also refuses bodies over 1 MB by default, which blocks attachments: set `client_max_body_size 11m;`.
- Attachments: up to 3 PDF, JPG or PNG files, 10 MB in total. The server checks each file's first bytes, not just its name. Files stay in memory and go out on the email. Nothing is written to disk.
- The server logs a failed send by its error code only, never the message or the sender.

## What we looked at

| Option                  | Why not                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Next.js                 | Better link previews and search, but nobody has confirmed they know it. Express can add basic previews for course pages |
| Render free             | The web service sleeps after 15 idle minutes, and free databases expire after 30 days                                   |
| Vercel free             | Personal, non-commercial sites only                                                                                     |
| Supabase free           | The project pauses after a week of low activity                                                                         |
| Cloudflare Workers free | 10 ms of processing time per request, and Next.js needs an adapter                                                      |

Free-plan limits were checked on 15 December 2026 and can change.

## To prove before building on it

- [ ] A "hello" page on the server opens on mobile data at a cpesu.com test address, over HTTPS
- [ ] The server's owner knows the site publishes reviews that name lecturers, and agrees
- [ ] One named person looks after the server: updates, HTTPS and backups
- [ ] A KMUTT account signs in without admin approval (issue #2)
