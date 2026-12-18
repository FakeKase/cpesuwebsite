import { useEffect } from 'react';
import { Link } from 'react-router';
import SiteNav from './SiteNav.jsx';
import backIcon from '../assets/icons/back.svg';

// A page of text: the rules and the privacy notice (#18).
// Figma: M13, M14 (phone), D13, D14 (desktop). `current` is the part of the
// site the page belongs to: the navbar marks it and the back arrow goes there.
export default function InfoPage({ title, intro, sections, current }) {
  useEffect(() => {
    document.title = `${title} · CPE Student Union`;
    window.scrollTo(0, 0); // the links sit at the bottom of other pages
    return () => {
      document.title = 'CPE Student Union';
    };
  }, [title]);

  return (
    <div className="page info-page">
      <SiteNav current={current} />
      <main className="info">
        <Link className="back" to={current ?? '/'} aria-label={current ? 'กลับ' : 'กลับหน้าแรก'}>
          <img src={backIcon} alt="" width="14.5833" height="12.75" />
        </Link>
        <h1>{title}</h1>
        <p className="info-intro">{intro}</p>
        {sections.map((section, i) => (
          <section key={section.title}>
            <h2>
              {i + 1}. {section.title}
            </h2>
            {section.text.map((t) => (
              <p key={t}>{t}</p>
            ))}
            {section.link && (
              <Link className="text-link" to="/contact">
                {section.link}
              </Link>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
