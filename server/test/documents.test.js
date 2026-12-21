// Document downloads (#12): Thai file names, with an ASCII fallback.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { attachment, documents } from '../src/documents.js';

test('attachment gives the ASCII file name and the Thai title', () => {
  assert.equal(
    attachment('general-request.pdf', 'คำร้องทั่วไป.pdf'),
    `attachment; filename="general-request.pdf"; filename*=UTF-8''${encodeURIComponent('คำร้องทั่วไป.pdf')}`,
  );
});

test('attachment escapes characters that break the header', () => {
  const header = attachment('a"b\\cก.pdf', "แบบ (มีโครงการ)'*.pdf");
  assert.match(header, /filename="a_b_c_\.pdf"/);
  assert.match(header, /%28/);
  assert.match(header, /%29/);
  assert.match(header, /%27/);
  assert.match(header, /%2A/);
  assert.doesNotMatch(header.split("UTF-8''")[1], /[()'* ]/);
});

test('a download has no question marks in its fallback name', async () => {
  const app = express();
  app.use('/api/documents', documents);
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/documents/general-request.pdf`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('content-type'), 'application/pdf');
    const disposition = res.headers.get('content-disposition');
    assert.match(disposition, /^attachment; filename="general-request\.pdf"; filename\*=UTF-8''/);
    assert.ok(decodeURIComponent(disposition.split("UTF-8''")[1]) === 'คำร้องทั่วไป.pdf');
    assert.ok((await res.arrayBuffer()).byteLength > 0);
  } finally {
    server.close();
  }
});

test('downloads work when DOCUMENTS_DIR is a relative path', async () => {
  const absolute = fileURLToPath(new URL('../../documents', import.meta.url));
  const before = process.env.DOCUMENTS_DIR;
  process.env.DOCUMENTS_DIR = path.relative(process.cwd(), absolute) || '.';
  // A fresh copy of the module, so it reads the relative folder.
  const { documents: relative } = await import('../src/documents.js?relative');
  if (before === undefined) delete process.env.DOCUMENTS_DIR;
  else process.env.DOCUMENTS_DIR = before;

  const app = express();
  app.use('/api/documents', relative);
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/documents/general-request.pdf`);
    assert.equal(res.status, 200);
  } finally {
    server.close();
  }
});
