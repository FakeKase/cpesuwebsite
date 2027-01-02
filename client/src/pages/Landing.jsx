import { Link } from 'react-router';
import logo from '../assets/logo.png';
import Footer from '../components/Footer.jsx';

const icon = (paths) => (
  <svg
    width="21"
    height="21"
    viewBox="0 0 21 21"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {paths}
  </svg>
);

const doors = [
  {
    to: '/reviews',
    title: 'รีวิววิชา',
    text: 'อ่านรีวิวจากรุ่นพี่ก่อนลงทะเบียน',
    icon: icon(
      <>
        <path d="M1.75 3.5H7a3.5 3.5 0 0 1 3.5 3.5v11.375a2.625 2.625 0 0 0-2.625-2.625H1.75Z" />
        <path d="M19.25 3.5H14A3.5 3.5 0 0 0 10.5 7v11.375a2.625 2.625 0 0 1 2.625-2.625h6.125Z" />
      </>,
    ),
  },
  {
    to: '/timetable',
    title: 'ดูตารางเรียน',
    text: 'ตารางเรียนตามหลักสูตรและชั้นปี',
    icon: icon(
      <>
        <rect x="2.625" y="4.375" width="15.75" height="14" rx="1.75" />
        <path d="M2.625 8.75h15.75M7 2.625v3.5M14 2.625v3.5" />
      </>,
    ),
  },
  {
    to: '/documents',
    title: 'เอกสาร',
    text: 'แบบฟอร์มต่าง ๆ สำหรับติดต่อองค์กรนักศึกษา',
    icon: icon(
      <>
        <path d="M12.25 2.625H6.125a1.75 1.75 0 0 0-1.75 1.75v12.25a1.75 1.75 0 0 0 1.75 1.75h8.75a1.75 1.75 0 0 0 1.75-1.75V7Z" />
        <path d="M12.25 2.625V7h4.375M7.875 11.375h5.25M7.875 14.875h5.25" />
      </>,
    ),
  },
  {
    to: '/contact',
    title: 'ติดต่อเรา & ส่งเอกสาร',
    text: 'ส่งข้อความถึงองค์กรนักศึกษา',
    icon: icon(
      <path d="M18.375 10.063a7.35 7.35 0 0 1-7.875 7.35 7 7 0 0 1-3.15-.7l-4.725 1.662L4.288 13.65a7.4 7.4 0 0 1-1.663-3.588 7.44 7.44 0 0 1 7.875-7.437 7.45 7.45 0 0 1 7.875 7.438Z" />,
    ),
  },
  {
    to: '/follow',
    title: 'ช่องทางติดตาม',
    text: 'ติดตามข่าวสารทาง Facebook และ Instagram',
    icon: icon(
      <>
        <path d="M15.75 7a5.25 5.25 0 0 0-10.5 0c0 6.125-2.625 7.875-2.625 7.875h15.75S15.75 13.125 15.75 7Z" />
        <path d="M12.014 18.375a1.75 1.75 0 0 1-3.028 0" />
      </>,
    ),
  },
];

export default function Landing() {
  return (
    <div className="page landing-page">
      <header className="top">
        <img className="logo" src={logo} alt="CPE Student Union" width="84" height="38" />
      </header>

      <main className="landing">
        <h1>
          <span>องค์กรนักศึกษา</span>
          <span>วิศวกรรมคอมพิวเตอร์</span>
        </h1>
        <nav className="doors" aria-label="เมนูหลัก">
          {doors.map((door) => (
            <Link key={door.to} className="door" to={door.to}>
              <span className="door-icon">{door.icon}</span>
              <span className="door-text">
                <strong>{door.title}</strong>
                <span>{door.text}</span>
              </span>
              <svg
                className="chevron"
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m7.5 5 5 5-5 5" />
              </svg>
            </Link>
          ))}
        </nav>
      </main>

      <Footer />
    </div>
  );
}
