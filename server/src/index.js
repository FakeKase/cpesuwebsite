import express from 'express';
import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = process.env.PORT || 3000;
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');

// Health check: also proves the database is reachable when DATABASE_URL is set.
app.get('/api/health', async (req, res) => {
  let db = 'not configured';
  if (process.env.DATABASE_URL) {
    const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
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

// Serve the built React app, and send unknown paths to it (client-side routing).
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(port, () => console.log(`Listening on http://localhost:${port}`));
