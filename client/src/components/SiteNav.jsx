import { Link } from 'react-router';
import logo from '../assets/logo.png';
import externalIcon from '../assets/icons/external.svg';
import { SHOW_LOGIN } from '../config.js';

// Desktop navigation on inner pages (D7, D8). Hidden on phones, which use a
// back bar instead. `current` is the path of the page that is open.
const LINKS = [
  { to: '/reviews', label: 'รีวิววิชา' },
  { to: '/documents', label: 'เอกสาร' },
];

export default function SiteNav({ current }) {
  const here = (to) => (to === current ? 'page' : undefined);
  return (
    <header className="site-nav">
      <Link to="/">
        <img className="logo" src={logo} alt="หน้าแรก" width="84" height="38" />
      </Link>
      <nav className="site-nav-links" aria-label="เมนูหลัก">
        {LINKS.map((l) => (
          <Link key={l.to} to={l.to} aria-current={here(l.to)}>{l.label}</Link>
        ))}
        <a href="https://shop.cpesu.com" target="_blank" rel="noopener noreferrer">
          ร้านค้า <img src={externalIcon} alt="" width="14" height="14" />
        </a>
        <Link to="/contact" aria-current={here('/contact')}>ติดต่อเรา</Link>
        {SHOW_LOGIN && <Link className="login" to="/login">เข้าสู่ระบบ</Link>}
      </nav>
    </header>
  );
}
