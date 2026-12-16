// Makes the keys that protect who wrote each review (#15, MP-5, MP-7).
//
//   node server/scripts/make-review-keys.js <folder for the private key>
//
// - Prints REVIEW_PUBLIC_KEY and AUTHOR_REF_SECRET for the server's .env.
// - Writes the PRIVATE key to review-private-key.pem in the folder you name.
//   Only the 2 key holders keep it, off the server: never put it in .env, in
//   this repo or in a backup. Without it nobody can ever see who wrote a
//   review, so both key holders keep a copy.
//
// Run it once, for the real site. Running it again makes new keys, and the
// old private key is still needed for reviews posted before.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const folder = process.argv[2];
if (!folder) {
  console.error('Name a folder for the private key, outside this repo, e.g. a USB drive:');
  console.error('  node server/scripts/make-review-keys.js E:\\keys');
  process.exit(1);
}
const file = path.resolve(folder, 'review-private-key.pem');
if (fs.existsSync(file)) {
  console.error(`${file} already exists. Move it first: it may be the only copy.`);
  process.exit(1);
}

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 3072,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(file, privateKey, { mode: 0o600, flag: 'wx' });

console.log(`Private key written to ${file}`);
console.log('Give a copy to the second key holder. Keep it off the server.\n');
console.log('Add these two lines to the server\'s .env:\n');
console.log(`REVIEW_PUBLIC_KEY=${Buffer.from(publicKey).toString('base64')}`);
console.log(`AUTHOR_REF_SECRET=${crypto.randomBytes(32).toString('hex')}`);
