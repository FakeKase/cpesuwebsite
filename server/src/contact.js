// Contact form (#13, CO-1 to CO-4).
// POST /api/contact sends one email to the union inbox. Reply goes to the
// student. Attachments stay in memory and go out on the email: nothing is
// stored, and the message itself is never logged.
import express from 'express';
import multer from 'multer';
import nodemailer from 'nodemailer';
import {
  DOCUMENT_TOPIC,
  TOPICS,
  MAX_MESSAGE,
  isEmail,
  cleanMessage,
} from '../../shared/contact-rules.js';

const MAX_FILES = 3;
const MAX_TOTAL = 10 * 1024 * 1024; // 10 MB for all files together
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
  return TYPES.find((t) => t.ext.includes(ext) && t.magic.every((b, i) => file.buffer[i] === b));
}

// Each file may be up to the whole 10 MB. The total is checked after upload.
const upload = multer({
  storage: multer.memoryStorage(),
  defParamCharset: 'utf8', // browsers send file names as UTF-8, e.g. Thai names
  limits: { files: MAX_FILES, fileSize: MAX_TOTAL, fields: 10, fieldSize: 20 * 1024 },
}).array('files', MAX_FILES);

// Counts requests per IP address in memory. It resets when the server
// restarts, which is fine for basic spam protection. A request takes its slot
// at the very start, before the upload is read, so many requests sent at once
// can't all slip through, and a blocked address can't fill memory with files.
// The slot is given back only when the union's side fails (mail not set up,
// or sending failed), so the student can try again.
const sent = new Map();
function takeSlot(ip, now = Date.now()) {
  const recent = (sent.get(ip) ?? []).filter((t) => now - t < LIMIT.windowMs);
  if (recent.length >= LIMIT.count) {
    sent.set(ip, recent);
    return null;
  }
  recent.push(now);
  sent.set(ip, recent);
  return now;
}
function giveBack(ip, slot) {
  const times = sent.get(ip);
  const i = times?.indexOf(slot) ?? -1;
  if (i !== -1) times.splice(i, 1);
}
setInterval(() => {
  for (const [ip, times] of sent) {
    if (times.every((t) => Date.now() - t >= LIMIT.windowMs)) sent.delete(ip);
  }
}, LIMIT.windowMs).unref();

// The settings the form can't send without. The server logs them at startup.
export const contactProblems = () => ['SMTP_HOST', 'CONTACT_TO'].filter((n) => !process.env[n]);

let transport;
function mailer() {
  if (contactProblems().length) return null;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  return transport;
}

const oneLine = (s) => s.replace(/[\r\n\t]+/g, ' ').trim();
const fail = (res, status, error) => res.status(status).json({ error });

export const contact = express.Router();

contact.post(
  '/',
  (req, res, next) => {
    const slot = takeSlot(req.ip);
    if (slot === null) return fail(res, 429, 'too many messages');
    res.locals.slot = slot;
    next();
  },
  (req, res, next) => {
    upload(req, res, (err) => {
      if (!err) return next();
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return fail(res, 400, 'too many files');
      }
      if (err.code === 'LIMIT_FILE_SIZE') return fail(res, 413, 'files too large');
      return fail(res, 400, 'bad form');
    });
  },
  async (req, res) => {
    const body = req.body ?? {};

    // Spam traps. "website" is a hidden field people never see, so only bots
    // fill it. "elapsed" is how long the form was open, in milliseconds,
    // measured by the page on its own clock, so a wrong clock on the student's
    // device doesn't matter. A bot gets a normal-looking answer, so it learns
    // nothing.
    const elapsed = Number(body.elapsed);
    if (body.website || !Number.isFinite(elapsed) || elapsed < MIN_FILL_MS) {
      return res.json({ ok: true });
    }

    const email = String(body.email ?? '').trim();
    const topic = String(body.topic ?? '');
    const message = cleanMessage(String(body.message ?? ''));
    if (!isEmail(email)) return fail(res, 400, 'bad email');
    if (!TOPICS.includes(topic)) return fail(res, 400, 'bad topic');
    if (!message) return fail(res, 400, 'bad message');
    if (message.length > MAX_MESSAGE) return fail(res, 400, 'message too long');

    const files = req.files ?? [];
    if (topic === DOCUMENT_TOPIC && !files.length) return fail(res, 400, 'attachment required');
    if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL) return fail(res, 413, 'files too large');
    const attachments = [];
    for (const f of files) {
      const type = typeOf(f);
      if (!type) return fail(res, 415, 'bad file type');
      attachments.push({
        filename: oneLine(f.originalname).slice(0, 120),
        content: f.buffer,
        contentType: type.mime,
      });
    }

    const transportOrNull = mailer();
    if (!transportOrNull) {
      giveBack(req.ip, res.locals.slot);
      return fail(res, 503, 'email not set up');
    }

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
      giveBack(req.ip, res.locals.slot);
      return fail(res, 502, 'send failed');
    }
    res.json({ ok: true });
  },
);
