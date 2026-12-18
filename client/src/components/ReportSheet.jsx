import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MAX_REPORT_DETAILS, REPORT_REASONS } from '../../../shared/report-rules.js';
import { closeDialog } from '../motion.js';
import closeIcon from '../assets/icons/close.svg';
import warningIcon from '../assets/icons/warning-orange.svg';

// Report sheet on phones (M12) and dialog on desktop (D12).
function ReportDialog({ review, onClose, onReported }) {
  const dialog = useRef(null);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (!reason || sending || dialog.current?.classList.contains('closing')) return;
    setSending(true);
    setError('');
    try {
      const res = await fetch(`/api/reviews/${encodeURIComponent(review.id)}/report`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason, details }),
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        await closeDialog(dialog.current);
        onReported(review, data);
        return;
      }
      if (res.status === 401) {
        setError('กรุณาเข้าสู่ระบบด้วยบัญชี KMUTT ก่อนรายงานรีวิว');
      } else if (res.status === 429) {
        setError('ส่งรายงานถี่เกินไป ลองใหม่อีกครั้งภายหลัง');
      } else {
        setError('ส่งรายงานไม่สำเร็จ ลองใหม่อีกครั้ง');
      }
    } catch {
      setError('ส่งรายงานไม่สำเร็จ ลองใหม่อีกครั้ง');
    } finally {
      setSending(false);
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      className="signin report-sheet"
      aria-labelledby="report-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        closeDialog(dialog.current);
      }}
      onClick={(e) => e.target === dialog.current && closeDialog(dialog.current)}
    >
      <form className="signin-body report-body" onSubmit={submit}>
        <div className="signin-head">
          <h2 id="report-title">รายงานรีวิวนี้</h2>
          <button
            type="button"
            className="report-close"
            aria-label="ปิด"
            onClick={() => closeDialog(dialog.current)}
          >
            <img src={closeIcon} alt="" width="24" height="24" />
          </button>
        </div>

        <p className="report-subtitle">เลือกเหตุผล (จำเป็น) รีวิวจะถูกซ่อนจนกว่าผู้ดูแลจะตรวจสอบ</p>

        <fieldset className="report-reasons">
          <legend className="visually-hidden">เหตุผลในการรายงาน</legend>
          {REPORT_REASONS.map((item) => (
            <label key={item} className="report-option">
              <input
                type="radio"
                name="reason"
                value={item}
                checked={reason === item}
                onChange={() => {
                  setReason(item);
                  setError('');
                }}
              />
              <span className="report-radio" aria-hidden="true" />
              <span className="report-option-label">{item}</span>
            </label>
          ))}
        </fieldset>

        <textarea
          className="report-details"
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={MAX_REPORT_DETAILS}
          placeholder="เพิ่มรายละเอียด (ไม่บังคับ)"
          aria-label="เพิ่มรายละเอียด (ไม่บังคับ)"
        />

        {error && (
          <p className="signin-error" role="alert">
            <img src={warningIcon} alt="" width="22" height="22" />
            {error}
          </p>
        )}

        <button type="submit" className="report-submit" disabled={!reason || sending}>
          {sending ? 'กำลังส่ง…' : 'ส่งรายงาน'}
        </button>
      </form>
    </dialog>,
    document.body,
  );
}

export default function ReportSheet({ review, onClose, onReported }) {
  if (!review) return null;
  return <ReportDialog key={review.id} review={review} onClose={onClose} onReported={onReported} />;
}
