import { useEffect } from 'react';
import { Route, Routes, useLocation, useNavigationType } from 'react-router';
import Landing from './pages/Landing.jsx';
import Placeholder from './pages/Placeholder.jsx';
import Documents from './pages/Documents.jsx';
import Contact from './pages/Contact.jsx';
import Follow from './pages/Follow.jsx';
import WriteReview from './pages/WriteReview.jsx';
import MyReviews from './pages/MyReviews.jsx';
import Course from './pages/Course.jsx';
import Rules from './pages/Rules.jsx';
import Privacy from './pages/Privacy.jsx';
import Search from './pages/Search.jsx';
import ReviewsHome from './pages/ReviewsHome.jsx';
import Admin from './pages/Admin.jsx';
import Timetable from './pages/Timetable.jsx';

export default function App() {
  const { pathname } = useLocation();
  const how = useNavigationType();
  // A newly opened page starts at the top; "back" keeps the browser's spot.
  useEffect(() => {
    if (how === 'PUSH') window.scrollTo(0, 0);
  }, [pathname, how]);

  return (
    // A new path is a new page, so it fades in (#43).
    <Routes key={pathname}>
      <Route path="/" element={<Landing />} />
      {/* Each placeholder is replaced by the issue that builds the page. */}
      <Route path="/reviews" element={<ReviewsHome />} />
      <Route path="/reviews/all" element={<Search />} />
      <Route path="/courses/:id" element={<Course />} />
      <Route path="/courses/:id/review" element={<WriteReview />} />
      <Route path="/documents" element={<Documents />} />
      <Route path="/timetable" element={<Timetable />} />
      <Route path="/reviews/write" element={<WriteReview />} />
      <Route path="/my-reviews" element={<MyReviews />} />{' '}
      {/* basic list; #22 builds the full page */}
      <Route path="/my-reviews/:id/edit" element={<WriteReview mode="edit" />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/follow" element={<Follow />} />
      <Route path="/rules" element={<Rules />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Placeholder title="ไม่พบหน้านี้" text="ลิงก์อาจไม่ถูกต้อง" footer />} />
    </Routes>
  );
}
