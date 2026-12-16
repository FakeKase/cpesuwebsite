// Offline helper for the 2 key holders to decrypt a sealed reviewer identity
// (#17, MP-5, MP-7). Runs strictly locally without connecting to the database
// or the server.
//
//   node server/scripts/unmask-review.js <path-to-review-private-key.pem> <sealed>
import fs from 'node:fs';
import { decryptSealed } from '../src/unmask.js';

const [keyPath, sealed] = process.argv.slice(2);
if (!keyPath || !sealed) {
  console.error('Usage: node server/scripts/unmask-review.js <private-key.pem> <sealed>');
  process.exit(1);
}

const privateKeyPem = fs.readFileSync(keyPath, 'utf8');
const identity = decryptSealed(privateKeyPem, sealed);
console.log(JSON.stringify(identity, null, 2));
