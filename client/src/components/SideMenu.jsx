import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router';
import externalIcon from '../assets/icons/external.svg';
import { closeDialog } from '../motion.js';
import Footer from './Footer.jsx';

// The phone menu (M2b): a button, and a drawer from the right.
export default function SideMenu() {
  const dialog = useRef(null);
  const close = () => closeDialog(dialog.current); // slides out first

  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-label="เมนู"
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M3.5 5.5h13M3.5 10h13M3.5 14.5h13" />
        </svg>
      </button>
      {createPortal(
        <dialog
          ref={dialog}
          className="drawer"
          aria-label="เมนู"
          onCancel={(e) => {
            e.preventDefault();
            close();
          }} // Escape
          // A click on the dimmed area lands on the dialog itself. A link closes
          // the drawer too, or it would stay open when the page doesn't change.
          onClick={(e) => (e.target === dialog.current || e.target.closest('a')) && close()}
        >
          <div className="drawer-body">
            <button type="button" className="drawer-close" aria-label="ปิดเมนู" onClick={close}>
              ✕
            </button>
            <nav aria-label="เมนูหลัก">
              <Link to="/reviews">รีวิววิชา</Link>
              <Link to="/timetable">ดูตารางเรียน</Link>
              <Link to="/documents">เอกสาร</Link>
              <Link to="/contact">ติดต่อเรา</Link>
              <a href="https://shop.cpesu.com" target="_blank" rel="noopener noreferrer">
                ร้านค้า <img src={externalIcon} alt="" width="14" height="14" />
              </a>
            </nav>
            <Footer />
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
