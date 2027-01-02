import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';
import externalIcon from '../assets/icons/external.svg';
import AuthButton from './AuthButton.jsx';

// Desktop navigation on inner pages (D7, D8). Hidden on phones, which use a
// back bar instead. `current` is the path of the page that is open.
const LINKS = [
  { to: '/reviews', label: 'รีวิววิชา' },
  { to: '/timetable', label: 'ดูตารางเรียน' },
  { to: '/documents', label: 'เอกสาร' },
];

// Where the line under the current page was. Each page draws its own navbar, so
// this is what lets the line run on from the last one.
let lastLine = null;

export default function SiteNav({ current }) {
  const nav = useRef(null);
  const line = useRef(null);

  useLayoutEffect(() => {
    const place = (at) => {
      // Just under the words, not under the taller sign-in button.
      line.current.style.transform = `translate(${at.left}px, ${at.top}px)`;
      line.current.style.width = `${at.width}px`;
    };
    // Nothing to measure on phones, where the navbar is hidden.
    const measure = () => {
      const link = nav.current.querySelector('a[aria-current="page"]');
      return link?.offsetWidth
        ? {
            left: link.offsetLeft,
            top: link.offsetTop + link.offsetHeight + 4,
            width: link.offsetWidth,
          }
        : null;
    };
    const move = () => {
      const at = measure();
      if (!at) return;
      place(at);
      lastLine = at;
    };

    const at = measure();
    if (at) {
      place(lastLine ?? at);
      line.current.getBoundingClientRect(); // settle there before sliding
      line.current.classList.add('slides');
      move();
    }
    // The links move when the sign-in button arrives, the font loads or the
    // window changes. Each of those changes a size somewhere in the navbar.
    const watch = new ResizeObserver(move);
    watch.observe(nav.current);
    nav.current.querySelectorAll('a').forEach((link) => watch.observe(link));
    return () => watch.disconnect();
  }, [current]);

  const here = (to) => (to === current ? 'page' : undefined);
  return (
    <header className="site-nav">
      <Link to="/">
        <img className="logo" src={logo} alt="หน้าแรก" width="84" height="38" />
      </Link>
      <nav ref={nav} className="site-nav-links" aria-label="เมนูหลัก">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} aria-current={here(l.to)}>
            {l.label}
          </Link>
        ))}
        <a href="https://shop.cpesu.com" target="_blank" rel="noopener noreferrer">
          ร้านค้า <img src={externalIcon} alt="" width="14" height="14" />
        </a>
        <Link to="/contact" aria-current={here('/contact')}>
          ติดต่อเรา
        </Link>
        <AuthButton />
        <span ref={line} className="nav-line" aria-hidden="true" />
      </nav>
    </header>
  );
}
