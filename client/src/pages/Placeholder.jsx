import { useEffect } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';

export default function Placeholder({ title, text = 'หน้านี้กำลังพัฒนา' }) {
  useEffect(() => {
    document.title = `${title} · CPE Student Union`;
    return () => {
      document.title = 'CPE Student Union';
    };
  }, [title]);

  return (
    <div className="page">
      <header className="top">
        <Link to="/">
          <img className="logo" src={logo} alt="กลับหน้าแรก" width="84" height="38" />
        </Link>
      </header>
      <main className="placeholder">
        <h1>{title}</h1>
        <p>{text}</p>
      </main>
    </div>
  );
}
