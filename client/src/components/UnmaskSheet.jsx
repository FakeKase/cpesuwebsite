import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_UNMASK_REASON, cleanUnmaskReason } from '../../../shared/moderation-rules.js';
import { closeDialog } from '../motion.js';
import { decryptSealedInBrowser } from '../unmask.js';
import closeIcon from '../assets/icons/close.svg';
import lockIcon from '../assets/icons/lock.svg';
import warningIcon from '../assets/icons/warning-orange.svg';

// Key-holder identity reveal modal (#17, MP-5, MP-7).
// Submitting a reason logs the access on the server and returns only the
// RSA-encrypted ciphertext; decryption uses the local .pem key in the browser.
function UnmaskDialog({ review, onClose, onLogged }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sealed, setSealed] = useState('');
  const [identity, setIdentity] = useState(null);
  const [decryptError, setDecryptError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  async function submitReason(e) {
    e.preventDefault();
    const cleaned = cleanUnmaskReason(reason);
    if (!cleaned || sending || dialog.current?.classList.contains('closing')) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/reviews/${encodeURIComponent(review.id)}/unmask`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: cleaned }),
      });
      if (res.ok) {
        const json = await res.json();
        setSealed(json.sealed);
        onLogged?.();
        return;
      }
      if (res.status === 403) {
        setError('เฉพาะผู้ถือกุญแจเท่านั้นที่เปิดดูตัวตนได้');
      } else if (res.status === 400) {
        setError('กรุณาระบุเหตุผลให้ถูกต้อง');
      } else {
        setError('บันทึกคำขอไม่สำเร็จ ลองใหม่อีกครั้ง');
      }
    } catch {
      setError('บันทึกคำขอไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSending(false);
    }
  }

  async function onPickKey(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setDecryptError('');
    setIdentity(null);
    try {
      const pem = await file.text();
      const plain = await decryptSealedInBrowser(pem, sealed);
      setIdentity(plain);
    } catch (err) {
      setDecryptError(err?.message || 'ถอดรหัสไม่สำเร็จ ตรวจสอบว่าเลือกกุญแจตรงชุด');
    }
  }

  async function copySealed() {
    try {
      await navigator.clipboard.writeText(sealed);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="signin report-sheet"
      aria-labelledby="unmask-title"
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); closeDialog(dialog.current); }}
      onClick={(e) => e.target === dialog.current && closeDialog(dialog.current)}
    >
      <div className="signin-body report-body">
        <div className="signin-head">
          <h2 id="unmask-title">ดูตัวตนผู้เขียน</h2>
          <button
            type="button"
            className="report-close"
            aria-label="ปิด"
            onClick={() => closeDialog(dialog.current)}
          >
            <img src={closeIcon} alt="" width="24" height="24" />
          </button>
        </div>

        {!sealed ? (
          <form className="unmask-form" onSubmit={submitReason}>
            <p className="report-subtitle">
              การเปิดดูตัวตนต้องระบุเหตุผล และระบบจะบันทึกประวัติไว้ทุกครั้ง กุญแจส่วนตัวจะไม่ถูกส่งขึ้นเซิร์ฟเวอร์
            </p>
            <textarea
              className="report-details"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              maxLength={MAX_UNMASK_REASON}
              placeholder="ระบุเหตุผลที่จำเป็นต้องเปิดดูตัวตน (เช่น คำร้องเรียนทางการ)"
              aria-label="เหตุผลในการเปิดดูตัวตน"
            />
            {error && (
              <p className="signin-error" role="alert">
                <img src={warningIcon} alt="" width="22" height="22" />
                {error}
              </p>
            )}
            <button
              type="submit"
              className="report-submit"
              disabled={!cleanUnmaskReason(reason) || sending}
            >
              {sending ? 'กำลังบันทึก…' : 'บันทึกเหตุผลและถอดรหัส'}
            </button>
          </form>
        ) : (
          <div className="unmask-result">
            <p className="unmask-note">
              <img src={lockIcon} alt="" width="14" height="14" />
              <span>บันทึกประวัติการเปิดดูแล้ว เลือกไฟล์กุญแจ <code>.pem</code> เพื่อถอดรหัสในเครื่องของคุณ</span>
            </p>

            <label className="unmask-file">
              <span>เลือกไฟล์ review-private-key.pem</span>
              <input type="file" accept=".pem,text/plain" onChange={onPickKey} />
            </label>

            {decryptError && (
              <p className="signin-error" role="alert">
                <img src={warningIcon} alt="" width="22" height="22" />
                {decryptError}
              </p>
            )}

            {identity && (
              <div className="unmask-identity">
                <p><strong>Account OID:</strong> <code>{identity.oid}</code></p>
                <p><strong>Tenant TID:</strong> <code>{identity.tid}</code></p>
              </div>
            )}

            <div className="unmask-cli">
              <div className="unmask-cli-head">
                <span>หรือถอดรหัสแบบออฟไลน์ผ่าน CLI</span>
                <button type="button" className="reported-undo" onClick={copySealed}>
                  {copied ? 'คัดลอกแล้ว' : 'คัดลอกข้อมูลเข้ารหัส'}
                </button>
              </div>
              <pre className="unmask-code">{`node server/scripts/unmask-review.js review-private-key.pem ${sealed}`}</pre>
            </div>
          </div>
        )}
      </div>
    </dialog>,
    document.body,
  );
}

export default function UnmaskSheet({ review, onClose, onLogged }) {
  if (!review) return null;
  return <UnmaskDialog key={review.id} review={review} onClose={onClose} onLogged={onLogged} />;
}
