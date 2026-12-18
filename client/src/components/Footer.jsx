import { Link } from 'react-router';
import { SOCIALS } from '../socials.js';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="socials">
        {SOCIALS.map((s) => (
          <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer">
            {s.name}
          </a>
        ))}
      </div>
      <div className="legal">
        <Link to="/rules">กฎการรีวิว</Link>
        <Link to="/privacy">นโยบายความเป็นส่วนตัว</Link>
      </div>
      <p>© 2026 องค์กรนักศึกษาวิศวกรรมคอมพิวเตอร์ KMUTT</p>
    </footer>
  );
}
