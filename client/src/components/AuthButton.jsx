import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router';
import SignInSheet from './SignInSheet.jsx';

// The orange login button, or the avatar and its menu when signed in (#14).
// Figma: M1c, M2c, D2c. Shows nothing until the server says sign-in works.
// A page with two of these sets reportProblem={false} on one, so a failed
// sign-in opens one pop-up and not two. Read-only (#23) hides it, except
// where `staff` is set: /admin, so moderators can still sign in and out.
// The last answer from /api/me, so the button doesn't blink on each page.
let lastMe = null;

export default function AuthButton({ reportProblem = true, staff = false }) {
  const [me, setMe] = useState(lastMe);
  const [params, setParams] = useSearchParams();
  // Microsoft sends people back with ?signin=not-kmutt or ?signin=failed.
  const [problem, setProblem] = useState(() => (reportProblem ? params.get('signin') : null));
  const [sheet, setSheet] = useState(Boolean(problem));
  const [menu, setMenu] = useState(false);
  const account = useRef(null);
  const { pathname, search } = useLocation();

  useEffect(() => {
    fetch('/api/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((answer) => {
        lastMe = answer;
        setMe(answer);
      })
      .catch(() => {});
  }, []);

  // Take ?signin= out of the address, so a refresh doesn't show the error again.
  useEffect(() => {
    if (!params.has('signin')) return;
    const next = new URLSearchParams(params);
    next.delete('signin');
    setParams(next, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    if (!menu) return undefined;
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !account.current.contains(e.target))) {
        setMenu(false);
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [menu]);

  if (!me?.available || (me.readOnly && !staff)) return null;

  async function signOut() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.reload();
  }

  if (!me.signedIn) {
    return (
      <>
        <button type="button" className="login" onClick={() => setSheet(true)}>
          เข้าสู่ระบบ
        </button>
        {sheet && (
          <SignInSheet
            problem={problem}
            returnTo={pathname + search}
            onClose={() => {
              setSheet(false);
              setProblem(null);
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="account" ref={account}>
      <button
        type="button"
        className="avatar"
        aria-label="บัญชีของฉัน"
        aria-expanded={menu}
        onClick={() => setMenu(!menu)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <circle cx="8" cy="5" r="3" />
          <path d="M2.5 14a5.5 5.5 0 0 1 11 0" />
        </svg>
      </button>
      {menu && (
        <div className="account-menu">
          <Link to="/my-reviews" onClick={() => setMenu(false)}>
            รีวิวของฉัน
          </Link>
          {(me.moderator || me.keyHolder) && (
            <Link to="/admin" onClick={() => setMenu(false)}>
              ผู้ดูแล
            </Link>
          )}
          <button type="button" onClick={signOut}>
            ออกจากระบบ
          </button>
        </div>
      )}
    </div>
  );
}
