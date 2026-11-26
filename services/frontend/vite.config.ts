import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `npm run dev` and `npm run start` (vite preview) honour PORT, default 8080.
// In the container the built bundle is served by nginx (see nginx.conf).
const port = Number(process.env.PORT) || 8080;

export default defineConfig({
  plugins: [react()],
  server: { host: true, port },
  preview: { host: true, port },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
});
