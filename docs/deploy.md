# Running cpesu.com

The handover guide for the live site (#20, WS-5, WS-6). It is written for the
next committee: follow it top to bottom for a new server, or jump to
"Day to day".

## What runs

Everything runs with Docker Compose from this repo on one server.

| Service  | What it does                                                            | Runs when        |
| -------- | ----------------------------------------------------------------------- | ---------------- |
| `db`     | PostgreSQL 16: the site's database and Umami's                          | always           |
| `app`    | The website and its API, on port 3000                                   | always           |
| `caddy`  | HTTPS for cpesu.com and stats.cpesu.com, certificates renewed by itself | `proxy` profile  |
| `umami`  | Visitor counting without cookies (WS-3), at stats.cpesu.com             | `stats` profile  |
| `backup` | Nightly encrypted backups, copied to the union's Google Drive (WS-7)    | `backup` profile |

`COMPOSE_PROFILES` in `.env` picks the extras. On the server it is
`proxy,stats,backup`. Locally and in CI it is empty, so only `db` and `app` run.

## Questions for the department first

The server is a department machine, so ask before launch:

1. Can we run Docker and Docker Compose on it, and keep it running after a reboot?
2. Can we use ports 80 and 443, or does the department's own web server handle
   HTTPS and forward to us? If it does, leave out the `proxy` profile (see
   "Behind the department's web server").
3. Can the machine reach the internet on 443, for Microsoft sign-in, Google
   Drive backups, the mail server and HTTPS certificates?
4. Which SMTP server can send the contact form's mail? We need its address, port,
   and a user and password.
5. Who else has root on the machine? They could read the database and the
   server's secrets (see the privacy page).

## First setup

### 1. The server

Install Docker with the Compose plugin and git. Then:

```bash
git clone https://github.com/FakeKase/cpesuwebsite.git
cd cpesuwebsite
cp .env.example .env
chmod 600 .env
```

Everything below goes into `.env`, which is never committed.

### 2. DNS

In the cpesu.com DNS settings, **a day before launch**:

1. Write down the current records for `cpesu.com` and `www`. They are the way back
   (see "Rolling back").
2. Lower their TTL to 300 seconds (5 minutes), so a switch takes effect fast.
3. Add `stats.cpesu.com` pointing to the new server.

On launch day, point `cpesu.com` and `www.cpesu.com` to the new server. Leave
`shop.cpesu.com` alone.

### 3. Basic settings

```ini
POSTGRES_PASSWORD=<openssl rand -hex 24>
COMPOSE_PROFILES=proxy,stats,backup
APP_BIND=127.0.0.1
TRUST_PROXY=1
SITE_DOMAIN=cpesu.com
STATS_DOMAIN=stats.cpesu.com
BASE_URL=https://cpesu.com
CONTACT_TO=studentunion@cpe.kmutt.ac.th
SMTP_HOST=...   # and SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_FROM if needed
UMAMI_APP_SECRET=<openssl rand -hex 32>
```

`APP_BIND=127.0.0.1` keeps plain `http://<server>:3000` closed from outside;
people reach the site only through Caddy's HTTPS.

### 4. Microsoft sign-in

As in "Sign-in" in the README, with the real address:

- Add the redirect URI `https://cpesu.com/api/auth/callback` to the app registration.
- Put `MICROSOFT_TENANT_ID`, `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET` in `.env`.
- Set `SESSION_SECRET` to `openssl rand -hex 32`.
- **Write the client secret's expiry date in the union calendar.** When it
  expires, sign-in stops.

### 5. Review keys

The two key holders make the keys on their own computer, never on the server
(see "How anonymity works" in `docs/tech-stack.md`):

```bash
node server/scripts/make-review-keys.js <folder outside the repo>
```

Put `REVIEW_PUBLIC_KEY` and `AUTHOR_REF_SECRET` in the server's `.env`. The
private key stays with the key holders, offline.

### 6. Moderators

`MODERATOR_OIDS` and `KEY_HOLDER_OIDS` are comma-separated Microsoft account
object IDs. Find a person's in the Entra admin centre, under **Users**, as
**Object ID**. One report hides a review until a moderator decides (MP-1), so
**set at least one moderator before posting opens**. The server log says how
many it has: `Moderators: 2, key holders: 2.`

### 7. Backups

Backups are encrypted with [age](https://age-encryption.org). The server holds
only the public key, so it can write backups but not read them.

1. **Key.** One key holder runs `age-keygen -o cpesu-backup-key.txt` on their
   own computer. It prints the public key, `age1...`. Keep the file offline,
   with a copy at the other key holder. Without it, no backup can be restored.
2. In `.env`: `BACKUP_AGE_RECIPIENT=age1...` and `BACKUP_REMOTE=gdrive:cpesu-backups`.
3. **Google Drive.** Use the union's Google account, not a personal one (WS-5).
   On the server:

   ```bash
   docker compose run --rm backup rclone config
   ```

   Make a remote named `gdrive`, of type `drive`, with scope `drive.file`. When
   it asks about auto config, answer `n`. It then gives a command,
   `rclone authorize "drive" ...`, to run on a computer with a browser and
   rclone installed. Sign in there as the union account and paste the result
   back. The settings are saved in `deploy/rclone/rclone.conf`, which is never
   committed.

The job backs up once when it starts, then every night at 03:00 Thai time. It
keeps 29 days of copies, so deleted data leaves backups within 30 days, as the
privacy page promises. A copy's age comes from the date in its name
(`cpesu-2026-12-17_0300.dump.age`), not from the time Google Drive reports, and
only files named that way are deleted. Anything else in the folder is left alone.

If the database can't be reached or the upload fails, the run fails, and the
`backup` container shows as unhealthy until the next good run. A database that
doesn't exist yet (`umami`, before visitor counting is set up) is skipped.

### 8. Start

```bash
docker compose up -d --build
docker compose exec app npm --prefix server run db:import-courses
docker compose exec app npm --prefix server run db:import-padlet
```

The two imports are needed once, on a new database. Without them the site has
no courses. Both are safe to run again.

Check:

- `https://cpesu.com/api/health` returns `"db":"ok"`.
- `docker compose logs app` says "Contact form is on.", "Sign-in is on.", "Reviews are on." and the
  number of moderators.
- `docker compose ps` shows `backup` as healthy, and `docker compose logs backup`
  says `backup: done`.

### 9. Visitor counting

1. Open `https://stats.cpesu.com` and sign in as `admin` / `umami`. **Change the
   password at once**, and keep the new one in the union's password list.
2. Add a website with the domain `cpesu.com`. Copy its website ID.
3. In `.env`:

   ```ini
   UMAMI_SCRIPT_URL=https://stats.cpesu.com/script.js
   UMAMI_WEBSITE_ID=<the website ID>
   ```

4. `docker compose up -d app`. The log says "Visitor counting is on."

Umami's database is made when the `db` volume is new. On an older volume,
make it once: `docker compose exec db createdb -U cpesu umami`.

### 10. Test a restore

#20 asks for one backup to be restored before launch. A key holder does this on
their own computer, so the private key never touches the server:

1. Download the newest `cpesu-<date>.dump.age` from the union's Google Drive.
2. Decrypt and load it into a throwaway database:

   ```bash
   age -d -i cpesu-backup-key.txt -o cpesu.dump cpesu-<date>.dump.age
   docker run -d --name restore-test -e POSTGRES_PASSWORD=x postgres:16-alpine
   docker cp cpesu.dump restore-test:/cpesu.dump
   docker exec restore-test pg_restore -U postgres -d postgres --no-owner /cpesu.dump
   docker exec restore-test psql -U postgres -c 'select count(*) from "Review"'
   docker rm -f restore-test
   ```

3. The count should match the site. Delete `cpesu.dump` afterwards: it is not
   encrypted.

## Day to day

| Task              | How                                                                                                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Update the site   | `git pull && docker compose up -d --build`. Migrations run when the app starts.                                                                                               |
| See what happened | `docker compose logs --tail 100 app` (or `backup`, `caddy`)                                                                                                                   |
| Check backups     | `docker compose ps`: `backup` turns unhealthy when the last run failed, or the last good backup is over 26 hours old. `docker compose logs backup` shows why.                 |
| Read-only (#23)   | `READ_ONLY=1` in `.env`, then `docker compose up -d app`. Login, writing and reporting are hidden and refused, and moderators can still use `/admin`. Remove it the same way. |
| Add a moderator   | Add their object ID to `MODERATOR_OIDS`, then `docker compose up -d app`.                                                                                                     |
| End every sign-in | Change `SESSION_SECRET`, then `docker compose up -d app`.                                                                                                                     |

Renew before they expire: the Microsoft client secret, and the cpesu.com domain.
HTTPS certificates renew by themselves.

## Restoring the real database

Only if the database is lost. A key holder decrypts the backup on their own
computer, as in "Test a restore", and copies `cpesu.dump` to the server:

```bash
docker compose stop app
docker compose exec -T db pg_restore -U cpesu -d cpesu --clean --if-exists --no-owner < cpesu.dump
docker compose start app
rm cpesu.dump
```

## Rolling back

If the new site has to come down, put the old `cpesu.com` and `www` DNS records
back (written down in step 2). With the TTL at 5 minutes, most people see the
old page within minutes. The new server can keep running meanwhile; nothing is
lost.

## Behind the department's web server

If the department's own web server does HTTPS:

- Leave `proxy` out of `COMPOSE_PROFILES`, and leave `APP_BIND` empty.
- Ask them to forward `cpesu.com` to port 3000 and `stats.cpesu.com` to port
  3001, to allow requests up to 11 MB (the contact form's attachments), and to
  pass `X-Forwarded-For`.
- Set `TRUST_PROXY` to the number of proxies in front of the app, usually 1.
  Without it every visitor shares one contact-form limit.
- Umami listens on `127.0.0.1:3001` only. If their web server is on another
  machine, change that port line in `docker-compose.yml` with them.

## On Coolify

Instead of the steps above, the site can run on [Coolify](https://coolify.io),
with a staging copy next to production. GitHub builds the image and Coolify runs
it:

- Every commit to `main` that passes CI is built, pushed to
  `ghcr.io/fakekase/cpesuwebsite:latest`, and deployed to staging
  (`.github/workflows/staging.yml`).
- **Actions → Release → Run workflow** tags that image `production` and deploys
  production (`.github/workflows/release.yml`).

Coolify uses `docker-compose.coolify.yml`, not `docker-compose.yml`. It has no
Caddy and no host ports. Visitors come in through a Cloudflare Tunnel, one per
environment: `cloudflared` connects out to Cloudflare, so the server needs no
open port, and Cloudflare does HTTPS. The `cpesu.com` DNS must be on Cloudflare.

### Setup

1. **Image access.** The GHCR package is private by default. Either make it
   public (Package settings on GitHub), or on the Coolify server run
   `docker login ghcr.io` with a GitHub token that has `read:packages`.
2. **Two resources**, staging and production. Each one is a Docker Compose
   resource from this repo, branch `main`, with compose file
   `/docker-compose.coolify.yml`.
3. **Environment variables**, in each resource. They are the same as in
   "Basic settings" and the steps after it, except:

   | Variable           | Staging             | Production          |
   | ------------------ | ------------------- | ------------------- |
   | `IMAGE_TAG`        | `latest`            | `production`        |
   | `COMPOSE_PROFILES` | empty               | `stats,backup`      |
   | `BASE_URL`         | the staging address | `https://cpesu.com` |

   Leave out `APP_BIND`, `SITE_DOMAIN` and `STATS_DOMAIN`. `TRUST_PROXY` is
   already 1, for `cloudflared`. Use a separate `POSTGRES_PASSWORD`,
   `SESSION_SECRET` and Microsoft redirect URI for staging, and send its contact
   mail to a test inbox.

4. **Tunnels.** In Cloudflare Zero Trust, under Networks → Tunnels, make two
   tunnels of type Cloudflared: `cpesu-staging` and `cpesu-production`. Copy
   each one's token into its resource as `CLOUDFLARE_TUNNEL_TOKEN`. Then add
   public hostnames:
   - production: `cpesu.com` → `http://app:3000` and `stats.cpesu.com` →
     `http://umami:3000`
   - staging: its own address → `http://app:3000`

   Caddy used to send `www.cpesu.com` to `cpesu.com`. Do that with a Cloudflare
   redirect rule now. Don't set domains on the services in Coolify: the tunnel
   replaces Coolify's proxy.

5. **Deploy webhooks.** In GitHub, under Settings → Secrets and variables →
   Actions, add:
   - `COOLIFY_TOKEN`: a Coolify API token with deploy permission.
   - `COOLIFY_STAGING_WEBHOOK` and `COOLIFY_PRODUCTION_WEBHOOK`: each resource's
     deploy webhook URL, from its Webhooks page.
6. **First deploy**, then once in each new database, from the Coolify terminal:
   - in `db`: `createdb -U cpesu umami` (production only)
   - in `app`: `npm --prefix server run db:import-courses` and
     `npm --prefix server run db:import-padlet`
7. **Backups** (production). In the `backup` terminal, run `rclone config` as in
   "Backups". The config is saved in the `rclone-config` volume, so it survives
   redeploys. Then restart `backup` and check that its log says `backup: done`.

`COMPOSE_PROFILES` works as on a plain server: Coolify writes it to the `.env`
file that Compose reads
([coolify#6395](https://github.com/coollabsio/coolify/issues/6395)).
