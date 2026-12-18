import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import logo from '../assets/logo.png';
import lockIcon from '../assets/icons/lock.svg';
import { browserStorage } from '../browser-storage.js';
import AuthButton from '../components/AuthButton.jsx';
import Footer from '../components/Footer.jsx';
import HomeSearch from '../components/HomeSearch.jsx';
import SideMenu from '../components/SideMenu.jsx';
import SiteNav from '../components/SiteNav.jsx';
import { clearSearches, readSearches, saveSearch } from '../../../shared/recent-searches.js';

// Course Review home (M2, M2a, D2, D2a).
export default function ReviewsHome() {
  const navigate = useNavigate();
  const params = new URLSearchParams(useLocation().search);
  const [recent, setRecent] = useState(() => readSearches(browserStorage()));

  useEffect(() => {
    document.title = 'รีวิววิชา · CPE Student Union';
    return () => {
      document.title = 'CPE Student Union';
    };
  }, []);

  function search(words) {
    saveSearch(browserStorage(), words);
    navigate(`/reviews/all?q=${encodeURIComponent(words)}`);
  }

  // /reviews?q=… was the results page before this screen existed.
  if (['q', 'category', 'year', 'lecturer', 'term', 'rating'].some((k) => params.has(k))) {
    return <Navigate replace to={`/reviews/all?${params}`} />;
  }

  return (
    <div className="home">
      <SiteNav current="/reviews" />
      <header className="top home-top">
        <Link to="/">
          <img className="logo" src={logo} alt="กลับหน้าแรก" width="84" height="38" />
        </Link>
        <div className="home-actions">
          {/* The navbar's button reports sign-in problems. */}
          <AuthButton reportProblem={false} />
          <SideMenu />
        </div>
      </header>

      <main className="home-main">
        <h1>วิชานี้ดีมั้ย?</h1>
        <HomeSearch />

        {recent.length > 0 && (
          <div className="recent">
            <div className="recent-head">
              <span className="recent-title">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.25"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <circle cx="7" cy="7" r="5.5" />
                  <path d="M7 4v3l2 1.5" />
                </svg>
                ค้นหาล่าสุด
              </span>
              <button
                type="button"
                className="recent-clear"
                aria-label="ล้างการค้นหาล่าสุด"
                onClick={() => {
                  clearSearches(browserStorage());
                  setRecent([]);
                }}
              >
                ✕
              </button>
            </div>
            <ul>
              {recent.map((words) => (
                <li key={words}>
                  <button type="button" onClick={() => search(words)}>
                    {words}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="home-note">
          <img src={lockIcon} alt="" width="13" height="13" /> ทุกรีวิวไม่แสดงชื่อผู้เขียน
          <Link className="text-link" to="/rules">
            อ่านกฎการรีวิว
          </Link>
        </p>
        <Link className="home-all" to="/reviews/all">
          ดูวิชาทั้งหมด →
        </Link>
      </main>
      <Footer />
    </div>
  );
}
