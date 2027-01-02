# AGENTS.md

The CPE Student Union site (cpesu.com): course reviews by CPE students at KMUTT, plus documents and a contact form. Setup and commands are in `README.md`, team workflow in `CONTRIBUTING.md`, and scope, stack decisions and deployment in `docs/`.

## Layout

- `client/` is React + Vite, `server/` is Express + Prisma on PostgreSQL. Both are plain JavaScript ES modules.
- `client`, `server` and `shared` are npm workspaces with one lockfile in the root. Install from the root, and add a dependency to its workspace: `npm install express --workspace server`.
- `shared/` holds rules both sides import by relative path (`../../shared/review-rules.js`): field limits, search, report and contact rules. A rule the page and the API must agree on lives there, once.

## Anonymity

Keeping reviewers anonymous is the constraint every change answers to (CR-8, MP-5, MP-7). Read "How anonymity works" in `docs/tech-stack.md` before touching reviews, sign-in, logging or backups.

- API answers list their fields explicitly (see `server/src/reviews.js`), so `authorEncrypted` and `authorRef` stay on the server.
- Someone else's review answers 404, the same as one that doesn't exist.
- Errors log their code only. A log line that mentions a review, a contact message or its sender carries no account id.
- `.env`, `*.pem`, `data/raw/` and anything that links a review to its author stay out of git.

## Optional features

A feature whose settings are missing turns itself off, and the server still starts. Sign-in, posting, visitor counting and the contact form log `... is off. Check: <settings>` at startup; the contact form also tells the student it isn't ready. New features follow the same pattern, and their settings go in `.env.example`.

`READ_ONLY=1` must stop every write a student can make (#23). Pass `readOnly` into new routes that write, as `server/src/index.js` does for auth and reviews.

## Database

- Change tables by editing `server/prisma/schema.prisma`, then in `server/`: `npx prisma migrate dev --name what-changed` and `npm run generate`.
- Prisma doesn't model CHECK constraints. Existing ones are hand-written at the end of the first migration; add new ones by hand to the generated migration's SQL.
- Years are Thai Buddhist years (2569, not 2026). The database rejects any year outside 2540–2700.
- A course is identified by code plus curriculum year, because codes get reused (CR-3).

## Checks

Run these from the root. Turborepo runs each workspace's script.

- `npm run format` and `npm run lint` (oxfmt and oxlint). The pre-commit hook runs both on staged files, and CI checks the whole repo.
- `npm test` runs the server tests with `node:test`. The review tests skip unless `TEST_DATABASE_URL` is set, and they delete every course and review in that database: point it at a throwaway, migrated database, never the one in `.env`.
- `npm test` also runs the client's `node:test` files (timetable helpers only). `npm run build` checks the rest of the client.
- After editing `documents/documents.json`, run `node server/scripts/check-documents.js`. After editing Padlet import data, run `node server/prisma/import-padlet.js --dry-run`. CI runs both.

## Writing

- Text students see is Thai.
- Docs, code comments and commit messages are plain, short English sentences, matching the existing docs. Comments say why, and cite the issue or requirement ID: `// One report hides a review until a moderator decides (MP-1)`.
- When behaviour that `docs/tech-stack.md` or `docs/deploy.md` describes changes, update that doc in the same change.

## Git

These rules replace the branch naming in `CONTRIBUTING.md`.

- Commit atomically: one logical change per commit, each leaving the tree working. A task that touches several concerns ends as several commits.
- Commit messages are Conventional Commits, one line only: `<type>(<area>): <message>`. The commit-msg hook checks this with commitlint (`commitlint.config.js`), which also rejects a body or footer. The area is `client` or `server`; leave it out when the change isn't confined to one of them. Examples: `feat(client): add the phone menu to the course review home`, `docs: explain the read-only switch`.
- Branches are named `<type>/<branch-name>`, using the type of the work: `feat/course-search`.
- When a hook fails, fix the cause and commit again.
- Merge a feature branch into `main` with a squash merge. The squashed commit's message, usually the pull request title, follows the same format.
