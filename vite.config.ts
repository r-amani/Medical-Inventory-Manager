import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 3000,
    open: false,
    proxy: {
      '/api/pharmeasy': {
        target: 'https://pharmeasy.in',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/pharmeasy/, '/api/search/search'),
      },
    },
  },
});
