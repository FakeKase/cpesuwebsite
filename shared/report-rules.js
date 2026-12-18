// Rules for reporting a review (#16), shared by the page and the server so both
// validate the same way. Plain JavaScript with no imports.

export const REPORT_REASONS = [
  'ข้อความหยาบคาย หรือโจมตีบุคคล',
  'ระบุชื่อ หรือข้อมูลส่วนตัวของผู้อื่น',
  'สแปม หรือโฆษณา',
  'ข้อมูลไม่เป็นความจริง',
  'อื่น ๆ',
];

export const MAX_REPORT_DETAILS = 500;

export function isReportReason(value) {
  return typeof value === 'string' && REPORT_REASONS.includes(value);
}

// Drop null characters, count line breaks as one character, and trim spaces.
// Empty details become null so optional notes aren't saved as blanks.
export function cleanReportDetails(value) {
  const cleaned = String(value ?? '')
    .replace(/\0/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
  return cleaned || null;
}
