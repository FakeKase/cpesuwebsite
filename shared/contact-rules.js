// Rules for the Contact form (#13), shared by the page and the server so both
// check the same way. Plain JavaScript with no imports, so both can load it.

export const DOCUMENT_TOPIC = 'ส่งเอกสาร';
export const TOPICS = ['ทั่วไป', DOCUMENT_TOPIC, 'รีวิววิชา', 'อื่น ๆ'];
export const MAX_MESSAGE = 5000;
export const MAX_EMAIL = 254;

const EMAIL = /^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\]]+$/;

export function isEmail(value) {
  return value.length <= MAX_EMAIL && EMAIL.test(value);
}

// A KMUTT address: the domain is kmutt.ac.th or ends in .kmutt.ac.th.
export function isKmuttEmail(value) {
  const domain = value.slice(value.lastIndexOf('@') + 1).toLowerCase();
  return domain === 'kmutt.ac.th' || domain.endsWith('.kmutt.ac.th');
}

// Forms send each line break as \r\n. Count it as one character, and ignore
// spaces at the start and end.
export function cleanMessage(value) {
  return value.replace(/\r\n?/g, '\n').trim();
}
