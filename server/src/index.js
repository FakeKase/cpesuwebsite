import express from 'express';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { documents } from './documents.js';
import { contact } from './contact.js';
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
const signIn = authOptions();
const missing = problems(signIn);
console.log(missing.length ? `Sign-in is off. Check: ${missing.join(', ')}` : 'Sign-in is on.');
const roles = createRoles();
const auth = createAuth({ ...signIn, roles });
app.use('/api', auth);
const identity = createIdentity();
console.log(identity.available ? 'Reviews are on.' : `Posting reviews is off. Check: ${identity.problems.join(', ')}`);
app.use('/api', createReviews({ prisma, sessionOf: auth.sessionOf, identity }));
app.use('/api', createAdmin({ prisma, sessionOf: auth.sessionOf, roles }));

// Unknown API routes answer with JSON, not the React page.
app.use('/api', (req, res) => res.status(404).json({ error: 'not found' }));

// Serve the built React app, and send unknown paths to it (client-side routing).
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
