// Checks documents/documents.json, which people edit by hand on GitHub.
// CI runs it on every pull request: a mistake fails the check with a message
// that says which entry to fix, instead of breaking the Documents page.
//
// Run it yourself with: node server/scripts/check-documents.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const folder =
  process.argv[2] || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../documents');
const listPath = path.join(folder, 'documents.json');
const errors = [];
const fail = (msg) => errors.push(msg);

let list;
try {
  list = JSON.parse(fs.readFileSync(listPath, 'utf8'));
} catch (err) {
  console.error(`documents.json is not valid JSON: ${err.message}`);
  console.error('Look for a missing or extra comma, or a missing quote, near that position.');
  process.exit(1);
}

const isText = (v) => typeof v === 'string' && v.length > 0;
const hasSpaces = (v) => v !== v.trim();
const fileOk = (name, ext, where) => {
  if (!isText(name)) return fail(`${where} is missing or empty.`);
  if (hasSpaces(name)) return fail(`${where} "${name}" has a space at the start or end.`);
  if (name !== path.basename(name))
    return fail(`${where} "${name}" must be a plain file name, with no folder.`);
  if (path.extname(name).toLowerCase() !== ext)
    return fail(`${where} "${name}" must end in ${ext}.`);
  const full = path.join(folder, name);
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
    fail(`${where} "${name}" is not in the documents folder. Check the spelling, or upload it.`);
  }
};

const { categories, documents } = list ?? {};
if (!Array.isArray(categories) || categories.length === 0) {
  fail('"categories" must be a list with at least one category name.');
} else {
  categories.forEach((c, i) => {
    if (!isText(c)) fail(`Category ${i + 1} must be a name in quotes.`);
    else if (hasSpaces(c)) fail(`Category "${c}" has a space at the start or end.`);
  });
  if (new Set(categories).size !== categories.length) fail('A category is listed twice.');
}

const allowed = new Set(['title', 'category', 'file', 'docx']);
const seen = new Set();
if (!Array.isArray(documents)) {
  fail('"documents" must be a list.');
} else {
  documents.forEach((d, i) => {
    const where = `Document ${i + 1}${isText(d?.title) ? ` ("${d.title}")` : ''}`;
    if (typeof d !== 'object' || d === null || Array.isArray(d)) {
      return fail(`${where} must be { ... } with title, category and file.`);
    }
    for (const key of Object.keys(d)) {
      if (!allowed.has(key))
        fail(`${where} has an unknown field "${key}". Allowed: title, category, file, docx.`);
    }
    if (!isText(d.title)) fail(`${where} needs a "title".`);
    else if (hasSpaces(d.title)) fail(`${where}: the title has a space at the start or end.`);
    if (!isText(d.category)) fail(`${where} needs a "category".`);
    else if (Array.isArray(categories) && !categories.includes(d.category)) {
      const hint = categories.includes(d.category.trim()) ? ' Remove the extra space.' : '';
      fail(`${where}: category "${d.category}" is not in "categories".${hint}`);
    }
    fileOk(d.file, '.pdf', `${where}: "file"`);
    if (d.docx !== undefined) fileOk(d.docx, '.docx', `${where}: "docx"`);
    for (const name of [d.file, d.docx]) {
      if (!isText(name)) continue;
      if (seen.has(name)) fail(`${where}: "${name}" is used by another document too.`);
      seen.add(name);
    }
  });
}

if (errors.length) {
  console.error(`documents.json has ${errors.length} problem(s):`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(
  `documents.json is OK: ${documents.length} documents in ${categories.length} categories.`,
);
