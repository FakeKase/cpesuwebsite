import express from 'express';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { documents } from './documents.js';
import { contact, contactProblems } from './contact.js';
import { courses } from './courses.js';
import { authOptions, createAuth, problems } from './auth.js';
import { createIdentity } from './identity.js';
import { createReviews } from './reviews.js';
import { createAdmin } from './admin.js';
import { createRoles } from './roles.js';
import { prisma } from './db.js';

const app = express();
const port = process.env.PORT || 3000;
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

// Behind a reverse proxy (nginx, Caddy), set TRUST_PROXY to the number of
// proxies, usually 1, so req.ip is the visitor and not the proxy. Without it
// every visitor would share one contact-form limit.
const trust = process.env.TRUST_PROXY;
if (trust) app.set('trust proxy', /^\d+$/.test(trust) ? Number(trust) : trust);

// Health check: also proves the database is reachable when DATABASE_URL is set.
app.get('/api/health', async (req, res) => {
  let db = 'not configured';
  if (process.env.DATABASE_URL) {
    const client = new pg.Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: 3000,
    });
    try {
      await client.connect();
      await client.query('select 1');
      db = 'ok';
    } catch {
      db = 'down';
    } finally {
      await client.end().catch(() => {});
    }
  }
  res.json({ ok: true, db });
});

app.use('/api/documents', documents);
app.use('/api/contact', contact);
app.use('/api/courses', courses);
// Read-only launch (#23): READ_ONLY=1 hides login, writing and reporting, and
// the server refuses them. Moderators can still sign in at /admin.
const readOnly = /^(1|true|yes|on)$/i.test(process.env.READ_ONLY ?? '');
if (readOnly) console.log('Read-only: posting, editing and reporting are off.');
const unsent = contactProblems();
console.log(
  unsent.length ? `Contact form is off. Check: ${unsent.join(', ')}` : 'Contact form is on.',
);
const signIn = authOptions();
const missing = problems(signIn);
console.log(missing.length ? `Sign-in is off. Check: ${missing.join(', ')}` : 'Sign-in is on.');
const roles = createRoles();
console.log(`Moderators: ${roles.moderatorCount}, key holders: ${roles.keyHolderCount}.`);
const auth = createAuth({ ...signIn, roles, readOnly });
app.use('/api', auth);
const identity = createIdentity();
console.log(
  identity.available
    ? 'Reviews are on.'
    : `Posting reviews is off. Check: ${identity.problems.join(', ')}`,
);
// One report hides a review until a moderator decides (MP-1), so reporting
// without a moderator would hide reviews for good.
if (!readOnly && identity.available && !missing.length && !roles.moderatorCount) {
  console.warn('Warning: no MODERATOR_OIDS. Reported reviews stay hidden until one is set.');
}
app.use('/api', createReviews({ prisma, sessionOf: auth.sessionOf, identity, readOnly }));
app.use('/api', createAdmin({ prisma, sessionOf: auth.sessionOf, roles }));

// Unknown API routes answer with JSON, not the React page.
app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));

// Visitor counting (#20, WS-3): Umami, which sets no cookies. The script goes
// into the page only when both settings are set and look right.
function statsTag(src = process.env.UMAMI_SCRIPT_URL, id = process.env.UMAMI_WEBSITE_ID) {
  if (!src && !id) return '';
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const url = URL.canParse(src ?? '') ? new URL(src) : null;
  if (url?.protocol !== 'https:' || !UUID.test(id ?? '')) {
    console.log('Visitor counting is off. Check: UMAMI_SCRIPT_URL (https://...), UMAMI_WEBSITE_ID');
    return '';
  }
  console.log('Visitor counting is on.');
  return `<script defer src="${url.href.replaceAll('"', '%22')}" data-website-id="${id}"></script>`;
}

// Serve the built React app, and send unknown paths to it (client-side routing).
if (fs.existsSync(dist)) {
  const page = fs
    .readFileSync(path.join(dist, 'index.html'), 'utf8')
    .replace('</head>', `${statsTag()}</head>`);
  app.use(express.static(dist, { index: false }));
  app.use((req, res) => res.type('html').send(page));
}

app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
