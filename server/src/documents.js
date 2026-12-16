// Student forms (DO-1, DO-2). The PDFs and their list live in /documents in the
// repo, so adding one is a commit. See documents/README.md.
import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const folder =
  process.env.DOCUMENTS_DIR ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../documents');

// Read on every request, so a changed list shows without a restart.
async function readList() {
  const text = await fs.readFile(path.join(folder, 'documents.json'), 'utf8');
  return JSON.parse(text);
}

// The size of a listed file, or null when the file is missing.
async function sizeOf(file) {
  try {
    const stat = await fs.stat(path.join(folder, file));
    return stat.isFile() ? stat.size : null;
  } catch {
    return null;
  }
}

export const documents = express.Router();

documents.get('/', async (req, res) => {
  const { categories, documents: list } = await readList();
  const rows = await Promise.all(
    list.map(async (d) => ({
      ...d,
      size: await sizeOf(d.file),
      ...(d.docx && { docxSize: await sizeOf(d.docx) }),
    })),
  );
  res.json({ categories, documents: rows });
});

// Only names in the list (a PDF, or its optional Word version) can be
// downloaded, so a request can't reach other files.
documents.get('/:file', async (req, res) => {
  const { documents: list } = await readList();
  const name = req.params.file;
  const doc = list.find((d) => d.file === name || d.docx === name);
  if (!doc || name !== path.basename(name) || (await sizeOf(name)) === null) {
    return res.status(404).json({ error: 'file missing' });
  }
  // Downloads under its Thai title, e.g. "คำร้องทั่วไป.pdf" or "คำร้องทั่วไป.docx".
  res.download(path.join(folder, name), doc.title + path.extname(name));
});
