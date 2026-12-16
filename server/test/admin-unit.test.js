import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { MAX_UNMASK_REASON, cleanUnmaskReason } from '../../shared/moderation-rules.js';
import { createIdentity } from '../src/identity.js';
import { createRoles, parseOidList } from '../src/roles.js';
import { decryptSealed } from '../src/unmask.js';

test('parseOidList and createRoles normalize case and whitespace', () => {
  const list = parseOidList('  Mod-1 , MOD-2,, ');
  assert.deepEqual([...list], ['mod-1', 'mod-2']);

  const roles = createRoles({
    MODERATOR_OIDS: 'Mod-1, mod-2',
    KEY_HOLDER_OIDS: 'Key-1, mod-2',
  });
  assert.equal(roles.moderatorCount, 2);
  assert.equal(roles.keyHolderCount, 2);

  assert.equal(roles.isModerator({ oid: 'MOD-1' }), true);
  assert.equal(roles.isKeyHolder({ oid: 'MOD-1' }), false);
  assert.equal(roles.isStaff({ oid: 'MOD-1' }), true);

  assert.equal(roles.isModerator({ oid: 'key-1' }), false);
  assert.equal(roles.isKeyHolder({ oid: 'KEY-1' }), true);
  assert.equal(roles.isStaff({ oid: 'key-1' }), true);

  assert.equal(roles.isModerator({ oid: 'mod-2' }), true);
  assert.equal(roles.isKeyHolder({ oid: 'mod-2' }), true);

  assert.equal(roles.isStaff({ oid: 'someone-else' }), false);
  assert.equal(roles.isStaff(null), false);
});

test('cleanUnmaskReason strips nulls, normalizes newlines and trims', () => {
  assert.equal(cleanUnmaskReason(undefined), '');
  assert.equal(cleanUnmaskReason('  \r\n\u0000 '), '');
  assert.equal(cleanUnmaskReason('  ตรวจสอบ\r\nตามคำร้อง \u0000 '), 'ตรวจสอบ\nตามคำร้อง');
  assert.equal(MAX_UNMASK_REASON, 500);
});

test('decryptSealed decrypts v1 RSA-OAEP ciphertext offline and rejects bad input', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  const identity = createIdentity({
    REVIEW_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
    AUTHOR_REF_SECRET: 's'.repeat(32),
  });
  const sealed = identity.encrypt({ tid: 'tenant-1', oid: 'student-42' });
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  assert.deepEqual(decryptSealed(privatePem, sealed), { v: 1, tid: 'tenant-1', oid: 'student-42' });
  assert.throws(() => decryptSealed(privatePem, 'invalid-format'));
});
