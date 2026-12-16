// Local-only RSA-OAEP decryption for key holders (#17, MP-5, MP-7).
// Private keys stay in browser memory only and are never uploaded.

function pemToDer(pem) {
  const match = String(pem ?? '').match(/-----BEGIN PRIVATE KEY-----([\s\S]+?)-----END PRIVATE KEY-----/);
  if (!match) {
    throw new Error('กรุณาใช้ไฟล์ PKCS#8 (.pem) ที่ขึ้นต้นด้วย BEGIN PRIVATE KEY');
  }
  const binary = atob(match[1].replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function decryptSealedInBrowser(privateKeyPem, sealed) {
  if (typeof sealed !== 'string' || !sealed.startsWith('v1.')) {
    throw new Error('รูปแบบข้อมูลที่เข้ารหัสไม่ถูกต้อง');
  }
  if (!globalThis.crypto?.subtle) {
    throw new Error('เบราว์เซอร์ไม่รองรับ Web Crypto (ต้องเปิดผ่าน localhost หรือ HTTPS)');
  }
  const der = pemToDer(privateKeyPem);
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSA-OAEP', hash: 'SHA-256' },
    false,
    ['decrypt'],
  );
  const plain = await crypto.subtle.decrypt(
    { name: 'RSA-OAEP' },
    key,
    base64ToBytes(sealed.slice(3)),
  );
  return JSON.parse(new TextDecoder().decode(plain));
}
