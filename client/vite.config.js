import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app calls the API at VITE_API_URL (default http://localhost:5000/api, see src/services/api.js).
// The /api proxy below is kept for convenience, e.g. if VITE_API_URL=/api is set locally.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
});
