import { defineConfig } from 'vite';
import { devDataPlugin } from './scripts/vite-devdata.mjs';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: { target: 'esnext' },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  plugins: [devDataPlugin()],
});
