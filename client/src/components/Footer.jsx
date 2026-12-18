import { Link } from 'react-router';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="socials">
        <a href="https://facebook.com/student.cpe.kmutt" target="_blank" rel="noopener noreferrer">
          Facebook
        </a>
        <a href="https://instagram.com/cpe_studentunion" target="_blank" rel="noopener noreferrer">
          Instagram
        </a>
      </div>
      <div className="legal">
        <Link to="/rules">กฎการรีวิว</Link>
        <Link to="/privacy">นโยบายความเป็นส่วนตัว</Link>
      </div>
      <p>© 2026 องค์กรนักศึกษาวิศวกรรมคอมพิวเตอร์ KMUTT</p>
    </footer>
  );
}
