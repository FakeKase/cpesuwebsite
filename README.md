# CPESU website

The CPE Student Union website for [cpesu.com](https://cpesu.com), built around course reviews by CPE students at KMUTT.

## Why

Few CPE students know that good course reviews already exist, because they sit on a Padlet board that is hard to find and search. We want those reviews on cpesu.com before students choose courses in January.

**Success:** half of CPE students visit by the end of next semester.

## Version 1

- **Course Review:** course pages, search, posting, reporting and moderation
- **Documents:** a searchable list of student forms and guides, kept in the repo and downloaded from the site
- **Contact us:** a form that emails the union inbox
- **Shop:** a link to the existing store at [shop.cpesu.com](https://shop.cpesu.com)

Full list: [docs/requirements.md](docs/requirements.md)

## Sprints

| Sprint                    | Dates (2026) | Goal                                                        |
| ------------------------- | ------------ | ----------------------------------------------------------- |
| 1. Setup                  | 15–17 Dec    | Team, stack, hosting and sign-in test are settled           |
| 2. Read-only site         | 18–22 Dec    | Students can find and read reviews. Could launch on its own |
| 3. Posting and moderation | 23–26 Dec    | Students can post and report. Go/no-go check on 26 Dec      |
| 4. Test and launch        | 27–31 Dec    | Tested on real phones, fixed and live                       |

If posting or moderation isn't ready on 26 December, we launch read-only and open posting later.

## Running it locally

The stack is confirmed in [docs/tech-stack.md](docs/tech-stack.md): React + Vite (`client/`), Express (`server/`) and PostgreSQL, run together with Docker Compose. The repo is one set of npm workspaces (`client`, `server`, `shared`), with one `npm install` and one lockfile in the root. [Turborepo](https://turborepo.dev) runs each workspace's `dev`, `build` and `test` from the root.

You need [Node.js](https://nodejs.org) 24 or newer. Docker is only needed for the database and the full setup.

`npm install` also sets up git hooks. Each commit formats and lints its staged files, and its message must be one line of [Conventional Commits](https://www.conventionalcommits.org), such as `fix(server): keep the query string after sign-in`. `npm run format` formats the whole repo, and `npm run lint` lints it.

### Option 1: develop the code

```bash
npm install
npm run dev     # the API on http://localhost:3000 and the website on http://localhost:5173
```

Open http://localhost:5173 for the landing page. The client forwards `/api` calls to the server, so http://localhost:5173/api/health should return `"ok":true`.

The database shows "not configured" in this mode. To use one:

```bash
cp .env.example .env       # in the repo root; change the password in both lines
docker compose up -d db

cd server
npm run generate           # build the database client
npm run migrate            # create the tables
npm run db:seed            # optional: made-up sample courses and reviews
```

Then start the server with `node --env-file=../.env --watch src/index.js`.

To change the tables, edit `server/prisma/schema.prisma` and run `npx prisma migrate dev --name what-changed` in `server/`, then `npm run generate`. Keep the hand-written rules at the end of the first migration.

### Option 2: run everything with Docker (like the real server)

```bash
cp .env.example .env      # then change POSTGRES_PASSWORD
docker compose up --build
```

The app applies new database migrations each time it starts.

Open http://localhost:3000 for the site; http://localhost:3000/api/health should return `"db":"ok"`. Stop with `Ctrl+C`; add `-v` to `docker compose down` to wipe the database.

A new database has no courses. Load the course list and the Padlet reviews once:

```bash
docker compose exec app npm --prefix server run db:import-courses
docker compose exec app npm --prefix server run db:import-padlet
```

For the real server (HTTPS, visitor counting, backups, rolling back), see [docs/deploy.md](docs/deploy.md).

### Sign-in (Microsoft, KMUTT accounts only)

Sign-in is off, and the login button hidden, until these settings are in `.env`. `.env.example` lists them.

1. In the [Microsoft Entra admin centre](https://entra.microsoft.com), open the app registration. It must stay **single tenant** (KMUTT only).
2. Under **Authentication**, add a **Web** redirect URI: `http://localhost:3000/api/auth/callback`. The real site adds its own `https://` address.
3. Under **Certificates & secrets**, create a client secret. Copy its **Value** into `MICROSOFT_CLIENT_SECRET`.
4. From **Overview**, copy the tenant ID and client ID into `.env`.
5. Set `SESSION_SECRET` to the output of `openssl rand -hex 32`.

Then build the website and start the server, from the repo root:

```bash
npm run build
node --env-file=.env server/src/index.js
```

Sign-in works on `localhost` or over HTTPS, not on a plain `http://` network address, so a phone needs the HTTPS site. A sign-in lasts 7 days. A client secret expires: note the date, and renew it before then.

**A session can't be revoked one at a time.** Signing out clears only that browser, so a copied session cookie keeps working until its 7 days are up. To end every session at once, change `SESSION_SECRET` and restart the server.

**Other accounts.** The registration is single tenant, so Microsoft stops a personal or other-university account on its own error page, and the person doesn't come back to the site. The site's "KMUTT accounts only" pop-up (M10b) appears only for a guest account in KMUTT's tenant.

`npm test` runs the sign-in against a stand-in for Microsoft.

### Posting reviews

Posting is off until `REVIEW_PUBLIC_KEY` and `AUTHOR_REF_SECRET` are in `.env`. For your own computer, make test keys:

```bash
node server/scripts/make-review-keys.js ../review-test-keys
```

Copy the two lines it prints into `.env`. For the real site, the 2 key holders make the keys and keep the private key off the server. See "How anonymity works" in [docs/tech-stack.md](docs/tech-stack.md).

To run the review tests, point them at an empty database. They delete every course and review in it:

```bash
TEST_DATABASE_URL=postgres://... npm test
```

### Check that it works

- `http://localhost:3000/api/health` (Docker) returns `{"ok":true,"db":"ok"}`.
- Any other path opens the React app, so links like `/courses/CPE100` will work later.

### Folders

| Folder      | What is in it                                      |
| ----------- | -------------------------------------------------- |
| `client/`   | The website (React + Vite)                         |
| `server/`   | The API and file downloads (Express)               |
| `docs/`     | Requirements and tech stack                        |
| `data/raw/` | Raw Padlet export. Git ignores it. Never commit it |

Never commit `.env`. See [CONTRIBUTING.md](CONTRIBUTING.md) for what must stay out of git.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you start a task.
