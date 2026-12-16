// Contact form (#13, CO-1 to CO-4).
// POST /api/contact sends one email to the union inbox. Reply goes to the
// student. Attachments stay in memory and go out on the email: nothing is
// stored, and the message itself is never logged.
import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';

export const TOPICS = ['ทั่วไป', 'รีวิววิชา', 'อื่น ๆ'];
const MAX_FILES = 3;
const MAX_TOTAL = 10 * 1024 * 1024; // 10 MB for all files together
const MAX_MESSAGE = 5000;
const MIN_FILL_MS = 3000; // people take longer than this to fill the form
const LIMIT = { count: 5, windowMs: 60 * 60 * 1000 }; // per address, per hour

// What each allowed file type starts with. The name and the browser's type
// can say anything, so the server checks the bytes.
const TYPES = [
  { ext: ['pdf'], mime: 'application/pdf', magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { ext: ['jpg', 'jpeg'], mime: 'image/jpeg', magic: [0xff, 0xd8, 0xff] },
  { ext: ['png'], mime: 'image/png', magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

function typeOf(file) {
  const ext = file.originalname.split('.').pop().toLowerCase();
  return TYPES.find(
    (t) => t.ext.includes(ext) && t.magic.every((b, i) => file.buffer[i] === b),
  );
}

// Each file may be up to the whole 10 MB. The total is checked after upload.
const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8', // browsers send file names as UTF-8, e.g. Thai names
  limits: { files: MAX_FILES, fileSize: MAX_TOTAL, fields: 10, fieldSize: 20 * 1024 },
}).array('files', MAX_FILES);

// Counts sends per IP address in memory. It resets when the server restarts,
// which is fine for basic spam protection.
const sent = new Map();
function overLimit(ip, now = Date.now()) {
  const recent = (sent.get(ip) ?? []).filter((t) => now - t < LIMIT.windowMs);
  sent.set(ip, recent);
  return recent.length >= LIMIT.count;
}
function remember(ip) {
  sent.get(ip).push(Date.now());
}
setInterval(() => {
  for (const [ip, times] of sent) {
    if (times.every((t) => Date.now() - t >= LIMIT.windowMs)) sent.delete(ip);
  }
}, LIMIT.windowMs).unref();

let transport;
function mailer() {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_TO } = process.env;
  if (!SMTP_HOST || !CONTACT_TO) return null;
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  return transport;
}

const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]+$/;
const oneLine = (s) => s.replace(/[\r\n\t]+/g, ' ').trim();
const fail = (res, status, error) => res.status(status).json({ error });

export const contact = express.Router();

contact.post('/', (req, res, next) => {
  upload(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return fail(res, 400, 'too many files');
    }
    if (err.code === 'LIMIT_FILE_SIZE') return fail(res, 413, 'files too large');
    return fail(res, 400, 'bad form');
  });
}, async (req, res) => {
  const body = req.body ?? {};

  // Spam traps. "website" is a hidden field people never see, so only bots
  // fill it. "startedAt" is when the page showed the form. A bot gets a
  // normal-looking answer, so it learns nothing.
  const startedAt = Number(body.startedAt);
  if (body.website || !startedAt || Date.now() - startedAt < MIN_FILL_MS) {
    return res.json({ ok: true });
  }

  const email = String(body.email ?? '').trim();
  const topic = String(body.topic ?? '');
  const message = String(body.message ?? '').trim();
  if (!EMAIL.test(email) || email.length > 254) return fail(res, 400, 'bad email');
  if (!TOPICS.includes(topic)) return fail(res, 400, 'bad topic');
  if (!message || message.length > MAX_MESSAGE) return fail(res, 400, 'bad message');

  const files = req.files ?? [];
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) return fail(res, 413, 'files too large');
  const attachments = [];
  for (const f of files) {
    const type = typeOf(f);
    if (!type) return fail(res, 415, 'bad file type');
    attachments.push({ filename: oneLine(f.originalname).slice(0, 120), content: f.buffer, contentType: type.mime });
  }

  const transportOrNull = mailer();
  if (!transportOrNull) return fail(res, 503, 'email not set up');
  if (overLimit(req.ip)) return fail(res, 429, 'too many messages');

  try {
    await transportOrNull.sendMail({
      from: process.env.CONTACT_FROM || process.env.SMTP_USER || process.env.CONTACT_TO,
      to: process.env.CONTACT_TO,
      replyTo: email,
      subject: `[ติดต่อเรา · ${topic}] ${oneLine(message).slice(0, 60)}`,
      text: `จาก: ${email}\nเรื่อง: ${topic}\n\n${message}\n\n—\nส่งจากหน้า "ติดต่อเรา" บนเว็บไซต์ กด Reply เพื่อตอบผู้ส่ง`,
      attachments,
    });
  } catch (err) {
    // Log the failure, not the message or the sender.
    console.error(`contact: sending failed (${err.code ?? err.name})`);
    return fail(res, 502, 'send failed');
  }
  remember(req.ip);
  res.json({ ok: true });
});
