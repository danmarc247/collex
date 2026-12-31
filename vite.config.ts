import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { e2eDir } from './scripts/e2e-config.ts';
import { bundleManifestPlugin } from './scripts/vite-bundleManifest.mjs';
import { devDataPlugin } from './scripts/vite-devdata.mjs';
import { packAnimsPlugin } from './scripts/vite-packAnims.mjs';
import { soundPacksPlugin } from './scripts/vite-soundPacks.ts';

export default defineConfig({
  define: {
    __OWNER_MUSIC__: JSON.stringify(readdirSync('public/music').filter((name) => name.endsWith('.mp3'))),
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
              // Keep lazy-only Three.js addons (SkeletonUtils, BufferGeometryUtils, Line2,
              // loaders, libs, Inspector) out of the initial boot preload chunk.
              tags: ['$initial'],
              test: (id: string) =>
                /[\\/]node_modules[\\/](?:three|camera-controls)[\\/]/.test(id) &&
                !/[\\/]examples[\\/]jsm[\\/](?:inspector|loaders|libs|utils|lines|math)[\\/]/.test(id),
              priority: 40,
            },
            {
              name: 'vendor-audio',
              test: /[\\/]node_modules[\\/](?:tone|standardized-audio-context|zzfx)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-viz',
              test: /[\\/]node_modules[\\/](?:gsap|xstate|zustand)[\\/]/,
              priority: 25,
            },
            {
              // The charts of the character screen (hud/inventory/lazyCharts.ts), loaded after the start.
              name: 'vendor-charts',
              test: /[\\/]node_modules[\\/]d3-(?!force|zoom|transition|drag|quadtree|timer|dispatch|ease)[^\\/]+[\\/]/,
              priority: 25,
            },
            {
              // Only the ink graph of the debug view lays out and zooms, so players do not download it.
              // After vendor-charts, which keeps the packages both need.
              name: 'vendor-graph',
              test: /[\\/]node_modules[\\/]d3-(?:force|zoom|transition|drag|quadtree|timer|dispatch)[\\/]/,
              priority: 24,
            },
            {
              name: 'vendor-sim',
              test: /[\\/]node_modules[\\/](?:koota|zod|yuka|rot-js|simplex-noise|pure-rand|flatbush|@yantra-core[\\/]sutra|tracery-grammar|@homie-rocks[\\/]scatter)[\\/]/,
              priority: 20,
            },
            {
              // Merge shared initial app modules into one boot chunk instead of emitting dozens of
              // tiny <3 KB modulepreload stubs, while keeping all lazy chunks (sectors, audio,
              // story, libraryLab, Inspector) strictly out of boot.
              name: 'boot-shared',
              tags: ['$initial'],
              includeDependenciesRecursively: false,
              minShareCount: 2,
              test: /[\\/]src[\\/]/,
              priority: 5,
            },
          ],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  plugins: [devDataPlugin(), packAnimsPlugin(), soundPacksPlugin(), bundleManifestPlugin()],
});
