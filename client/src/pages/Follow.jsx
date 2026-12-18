import { useEffect } from 'react';
import { Link } from 'react-router';
import SiteNav from '../components/SiteNav.jsx';
import backIcon from '../assets/icons/back.svg';
import externalIcon from '../assets/icons/external.svg';
import { SOCIALS } from '../socials.js';

// The union's Facebook and Instagram, as cards like the Documents page.
export default function Follow() {
  useEffect(() => {
    document.title = 'ช่องทางติดตาม · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  return (
    <div className="page docs-page">
      <SiteNav current="/follow" />

      <main className="docs">
        <div className="docs-top">
          <Link className="back" to="/" aria-label="กลับหน้าแรก">
            <img src={backIcon} alt="" width="14.5833" height="12.75" />
          </Link>
          <h1>ช่องทางติดตาม</h1>
        </div>

        <ul>
          {SOCIALS.map((s) => (
            <li key={s.href}>
              <a className="doc" href={s.href} target="_blank" rel="noopener noreferrer">
                <span className="doc-tile" aria-hidden="true">
                  {s.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="doc-text">
                  <strong>{s.name}</strong>
                  <span>{s.handle}</span>
                </span>
                <span className="doc-action">
                  <img src={externalIcon} alt="เปิดในแท็บใหม่" width="18" height="18" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
