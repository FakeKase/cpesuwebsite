import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, forward /api calls to the Express server.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
    // The pages import from ../shared and one file in ../data, both outside client/.
    fs: { allow: ['.', '../shared', '../data/timetable-2569-2.json'] },
  },
});
