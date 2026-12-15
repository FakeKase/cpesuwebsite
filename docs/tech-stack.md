# Tech stack

**Status: proposal.** The developers confirm or change this at the kickoff (issue #1). Written 15 December 2026.

## The stack

| Part | Choice | Why |
| --- | --- | --- |
| Frontend | React + Vite | Already used on an earlier project, so no learning time |
| Backend | Express, which also serves the built React app | One thing to deploy |
| Database | PostgreSQL + Prisma | Already used on an earlier project |
| Hosting | The server the union already has access to, run with Docker Compose | Always awake, and one command to start |
| Sign-in | Microsoft, KMUTT accounts only. Email codes as the backup | CR-7 |
| Moderation | A small admin page, plus a Discord alert for each report | Easy to hand over |
| Backups | Nightly, encrypted, copied off the server | A disk failure can't lose every review |

Vite, Prisma and Docker Compose are suggestions that haven't been discussed yet.

## How anonymity works

1. When a student posts, the server encrypts their identity with a **public key** and stores only the encrypted text.
2. The matching **private key** is never on the server, in this repo or in a backup. Two people hold it.
3. Unmasking a reviewer needs that key and a written reason, and each time is logged.
4. After posting, the student sees a **private edit link** once. Whoever has the link can edit or delete that review. If it's lost, they ask a moderator.

Watch out for:

- Logs, error reports and timestamps can also reveal an author. Don't log the signed-in account next to a review.
- Store only a hash of the edit link's secret, like a password.
- The site can't stop one person from reviewing the same course twice. Moderators watch for it.
- If both key holders lose the key, no reviewer can ever be unmasked. Agree on how it's stored and handed over.

## What we looked at

| Option | Why not |
| --- | --- |
| Next.js | Better link previews and search, but nobody has confirmed they know it. Express can add basic previews for course pages |
| Render free | The web service sleeps after 15 idle minutes, and free databases expire after 30 days |
| Vercel free | Personal, non-commercial sites only |
| Supabase free | The project pauses after a week of low activity |
| Cloudflare Workers free | 10 ms of processing time per request, and Next.js needs an adapter |

Free-plan limits were checked on 15 December 2026 and can change.

## To prove before building on it

- [ ] A "hello" page on the server opens on mobile data at a cpesu.com test address, over HTTPS
- [ ] The server's owner knows the site publishes reviews that name lecturers, and agrees
- [ ] One named person looks after the server: updates, HTTPS and backups
- [ ] A KMUTT account signs in without admin approval (issue #2)
