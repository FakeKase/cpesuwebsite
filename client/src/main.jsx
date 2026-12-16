import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '@fontsource/prompt/400.css';
import '@fontsource/prompt/500.css';
import '@fontsource/prompt/600.css';
import '@fontsource/prompt/700.css';
import './styles.css';
import App from './App.jsx';

// iPhone only shows a button being pressed (:active) if something listens for touch.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
