import { useEffect } from 'react';
import { Link } from 'react-router';
import logo from '../assets/logo.png';
import AuthButton from '../components/AuthButton.jsx';
import Footer from '../components/Footer.jsx';

export default function Placeholder({
  title,
  text = 'หน้านี้กำลังพัฒนา',
  signIn = false,
  footer = false,
}) {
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
        {signIn && <AuthButton />}
      </header>
      <main className="placeholder">
        <h1>{title}</h1>
        <p>{text}</p>
        <Link className="course-cta" to="/">
          กลับหน้าแรก
        </Link>
      </main>
      {footer && <Footer />}
    </div>
  );
}
