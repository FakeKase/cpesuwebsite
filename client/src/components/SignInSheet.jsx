import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import { closeDialog } from '../motion.js';
import warningIcon from '../assets/icons/warning-orange.svg';

// Sign-in sheet (phone, M10) and dialog (desktop, D10), over the current page.
const STATES = {
  start: {
    title: 'เข้าสู่ระบบ',
    text: 'ใช้บัญชี KMUTT ของคุณเพื่อเขียนรีวิว',
    button: 'เข้าสู่ระบบด้วย Microsoft',
  },
  'not-kmutt': {
    // M10b
    title: 'ใช้ได้เฉพาะบัญชี KMUTT',
    error: 'บัญชีที่คุณเลือกไม่ใช่บัญชี KMUTT ลองเลือกบัญชีมหาวิทยาลัยอีกครั้ง',
    button: 'เลือกบัญชีอื่น',
  },
  failed: {
    // M10c
    title: 'เข้าสู่ระบบไม่สำเร็จ',
    error: 'มีบางอย่างผิดพลาด หรือคุณยกเลิกการเข้าสู่ระบบ ลองอีกครั้งได้เลย',
    button: 'ลองอีกครั้ง',
  },
};

export default function SignInSheet({ problem, returnTo, text, onClose }) {
  const dialog = useRef(null);
  const state = STATES[problem] ?? STATES.start;
  const bodyText = !problem && text ? text : state.text;

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  // Rendered on <body>: the button that opens it can sit in a navbar that is
  // hidden on phones, and a modal inside a hidden parent blocks the page unseen.
  return createPortal(
    <dialog
      ref={dialog}
      className="signin"
      aria-labelledby="signin-title"
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        closeDialog(dialog.current);
      }} // Escape
      // A click on the dimmed area lands on the dialog itself.
      onClick={(e) => e.target === dialog.current && closeDialog(dialog.current)}
    >
      <div className="signin-body">
        <div className="signin-head">
          <h2 id="signin-title">{state.title}</h2>
          <button
            type="button"
            className="signin-close"
            aria-label="ปิด"
            onClick={() => closeDialog(dialog.current)}
          >
            ✕
          </button>
        </div>
        {bodyText && <p className="signin-text">{bodyText}</p>}
        {state.error && (
          <p className="signin-error">
            <img src={warningIcon} alt="" width="22" height="22" />
            {state.error}
          </p>
        )}
        {/* A full page load: the server redirects to Microsoft. */}
        <a
          className="signin-microsoft"
          href={`/api/auth/login?returnTo=${encodeURIComponent(returnTo)}`}
        >
          <span className="ms-logo" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          {state.button}
        </a>
        {problem === 'failed' ? (
          <Link className="signin-contact" to="/contact">
            ยังไม่ได้? ติดต่อเรา
          </Link>
        ) : (
          <p className="signin-hint">
            เฉพาะบัญชี KMUTT (@mail.kmutt.ac.th) หากหน้า Microsoft แสดงข้อผิดพลาด
            ให้ย้อนกลับแล้วเลือกบัญชีมหาวิทยาลัย
          </p>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
