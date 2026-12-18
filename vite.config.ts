import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'esnext' },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
});
