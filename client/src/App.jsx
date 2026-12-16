import { Route, Routes } from 'react-router';
import Landing from './pages/Landing.jsx';
import Placeholder from './pages/Placeholder.jsx';
import Documents from './pages/Documents.jsx';
import Contact from './pages/Contact.jsx';
import WriteReview from './pages/WriteReview.jsx';
import MyReviews from './pages/MyReviews.jsx';
import Course from './pages/Course.jsx';
import Rules from './pages/Rules.jsx';
import Privacy from './pages/Privacy.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      {/* Each placeholder is replaced by the issue that builds the page. */}
      <Route path="/reviews" element={<Placeholder title="รีวิววิชา" signIn footer />} /> {/* #21 */}
      <Route path="/courses/:id" element={<Course />} />
      <Route path="/courses/:id/review" element={<WriteReview />} />
      <Route path="/documents" element={<Documents />} />
      <Route path="/reviews/write" element={<WriteReview />} />
      <Route path="/my-reviews" element={<MyReviews />} /> {/* basic list; #22 builds the full page */}
      <Route path="/my-reviews/:id/edit" element={<WriteReview mode="edit" />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/rules" element={<Rules />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<Placeholder title="ไม่พบหน้านี้" text="ลิงก์อาจไม่ถูกต้อง" />} />
    </Routes>
  );
}
