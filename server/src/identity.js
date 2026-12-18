// Who wrote a review, kept so that only the 2 key holders can read it (#15,
// MP-5, MP-7). See "How anonymity works" in docs/tech-stack.md.
//
// - authorEncrypted: the account's tenant and object ids, encrypted with the
//   key holders' RSA public key. The server can lock it but never unlock it.
//   Each encryption is random, so two reviews by one person don't match.
// - authorRef: a keyed hash of the same ids, so My reviews can find a
//   person's reviews without unlocking anything.
//
// Nothing here is ever logged.
import crypto from 'node:crypto';

const MIN_BITS = 3072;

// REVIEW_PUBLIC_KEY may be the PEM itself (with real or "\n" line breaks), or
// the PEM in base64 on one line, which is easier to put in .env.
function readKey(value) {
  if (!value) return null;
  const text = value.includes('BEGIN')
    ? value.replace(/\\n/g, '\n')
    : Buffer.from(value, 'base64').toString('utf8');
  try {
    const key = crypto.createPublicKey(text);
    return key.asymmetricKeyType === 'rsa' && key.asymmetricKeyDetails.modulusLength >= MIN_BITS
      ? key
      : null;
  } catch {
    return null;
  }
}

export function createIdentity(env = process.env) {
  const publicKey = readKey(env.REVIEW_PUBLIC_KEY);
  const secret = env.AUTHOR_REF_SECRET;
  const problems = [
    !publicKey && `REVIEW_PUBLIC_KEY (an RSA public key of ${MIN_BITS} bits or more)`,
    !((secret?.length ?? 0) >= 32) && 'AUTHOR_REF_SECRET (32 characters or more)',
  ].filter(Boolean);

  return {
    available: problems.length === 0,
    problems,
    // { tid, oid } from the sign-in session.
    encrypt({ tid, oid }) {
      const plain = Buffer.from(JSON.stringify({ v: 1, tid, oid }));
      const sealed = crypto.publicEncrypt(
        { key: publicKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
        plain,
      );
      return `v1.${sealed.toString('base64')}`;
    },
    ref({ tid, oid }) {
      return crypto.createHmac('sha256', secret).update(`author.${tid}.${oid}`).digest('base64url');
    },
    reporterRef({ tid, oid }) {
      return crypto.createHmac('sha256', secret).update(`report.${tid}.${oid}`).digest('base64url');
    },
  };
}
