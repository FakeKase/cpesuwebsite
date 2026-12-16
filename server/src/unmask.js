// Offline RSA-OAEP decryption of sealed reviewer identities (#17, MP-5, MP-7).
// Kept separate from the server's runtime secrets: private keys never touch
// the server or .env.
import crypto from 'node:crypto';

export function decryptSealed(privateKeyPem, sealed) {
  if (typeof sealed !== 'string' || !sealed.startsWith('v1.')) {
    throw new Error('Unsupported sealed identity format');
  }
  const key = crypto.createPrivateKey(privateKeyPem);
  const cipher = Buffer.from(sealed.slice(3), 'base64');
  const plain = crypto.privateDecrypt(
    { key, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    cipher,
  );
  return JSON.parse(plain.toString('utf8'));
}
