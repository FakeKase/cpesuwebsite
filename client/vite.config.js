import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, forward /api calls to the Express server.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
    // The page imports rules from ../shared, which is outside client/.
    fs: { allow: ['.', '../shared'] },
  },
});
