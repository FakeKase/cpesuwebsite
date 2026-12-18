// Rules for moderation and unmasking reviewer identities (#17), shared by the
// admin page and the server. Plain JavaScript with no imports.

export const MAX_UNMASK_REASON = 500;

export function cleanUnmaskReason(value) {
  return String(value ?? '')
    .replace(/\0/g, '')
    .replace(/\r\n?/g, '\n')
    .trim();
}
