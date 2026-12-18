import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import editIcon from '../assets/icons/edit.svg';
import trashIcon from '../assets/icons/trash.svg';
import { CAME_FROM_HERE } from '../history.js';
import { closeDialog } from '../motion.js';

// What an author can do with their own review, on My reviews and the course
// page (CR-10). Figma: M11, M11c, M4c.

// A review a moderator removed can still be deleted, but not edited, and
// nothing can be edited while the site is read-only (canEdit false, #23).
export function OwnActions({ review, onDelete, canEdit = true }) {
  return (
    <div className="own-actions">
      {canEdit && review.status !== 'REMOVED' && (
        <Link className="edit" to={`/my-reviews/${review.id}/edit`} state={CAME_FROM_HERE}>
          <img src={editIcon} alt="" width="18" height="18" /> แก้ไข
        </Link>
      )}
      <button type="button" className="delete" onClick={() => onDelete(review)}>
        <img src={trashIcon} alt="" width="18" height="18" /> ลบ
      </button>
    </div>
  );
}

// Asks before deleting. `review` is the one to delete, or null when closed.
// `onDone` is told whether it worked.
export function DeleteDialog({ review, onClose, onDone }) {
  const dialog = useRef();

  useEffect(() => {
    if (review && !dialog.current.open) dialog.current.showModal();
  }, [review]);

  async function remove() {
    // The buttons can still be pressed while the dialog animates out. By then it
    // was cancelled or the delete has started, so do nothing.
    if (dialog.current.classList.contains('closing')) return;
    const { id } = review;
    closeDialog(dialog.current);
    const res = await fetch(`/api/reviews/${id}`, { method: 'DELETE' }).catch(() => null);
    onDone(res?.status === 204, id);
  }

  return (
    <dialog
      ref={dialog}
      className="confirm"
      aria-labelledby="confirm-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        closeDialog(dialog.current);
      }}
    >
      <h2 id="confirm-title">ลบรีวิวนี้?</h2>
      <p>ลบแล้วกู้คืนไม่ได้ รีวิวจะหายจากหน้าวิชาทันที</p>
      <div className="confirm-actions">
        <button type="button" className="cancel" onClick={() => closeDialog(dialog.current)}>
          ยกเลิก
        </button>
        <button type="button" className="danger" onClick={remove}>
          ลบรีวิว
        </button>
      </div>
    </dialog>
  );
}
