import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { e2eDir } from './scripts/e2e-config.ts';
import { devDataPlugin } from './scripts/vite-devdata.mjs';

export default defineConfig({
  define: {
    __OWNER_MUSIC__: JSON.stringify({
      files: readdirSync('public/music').filter((name) => name.endsWith('.mp3')),
      slots: JSON.parse(readFileSync('public/music/manifest.json', 'utf8')).slots,
    }),
  },
  base: process.env.BASE_PATH ?? '/',
  resolve: { dedupe: ['three'] },
  cacheDir: e2eDir ? `${e2eDir}/vite` : undefined,
  build: {
    outDir: e2eDir ? `${e2eDir}/dist` : 'dist',
    target: 'esnext',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-three',
              // Keep level-only textures, asset loaders and the debug Inspector in their lazy chunks.
              test: (id: string) =>
                /[\\/]node_modules[\\/](?:three|three-mesh-bvh|three\.quarks|camera-controls)[\\/]/.test(
                  id,
                ) && !/[\\/]examples[\\/]jsm[\\/](?:inspector|loaders|libs)[\\/]/.test(id),
              priority: 40,
            },
            {
              name: 'vendor-audio',
              test: /[\\/]node_modules[\\/](?:tone|standardized-audio-context|zzfx)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-viz',
              test: /[\\/]node_modules[\\/](?:d3(?:-[^\\/]+)?|gsap|xstate|zustand)[\\/]/,
              priority: 25,
            },
            {
              name: 'vendor-sim',
              test: /[\\/]node_modules[\\/](?:koota|zod|yuka|rot-js|simplex-noise|pure-rand|flatbush|@yantra-core[\\/]sutra|tracery-grammar)[\\/]/,
              priority: 20,
            },
            {
              name: 'sim-sectors',
              test: /[\\/]src[\\/]sim[\\/]enemies[\\/](?:act[2-5]|sector[23])/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  plugins: [devDataPlugin()],
});
