import { defineConfig } from 'vite';
import { devDataPlugin } from './scripts/vite-devdata.mjs';

export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  resolve: { dedupe: ['three'] },
  build: {
    target: 'esnext',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-three',
              // The debug Inspector is imported only on demand and stays out of this boot chunk.
              test: (id: string) =>
                /[\\/]node_modules[\\/](?:three|three-mesh-bvh|three\.quarks|tsl-textures|camera-controls)[\\/]/.test(
                  id,
                ) && !/[\\/]examples[\\/]jsm[\\/]inspector[\\/]/.test(id),
              priority: 40,
            },
            {
              name: 'vendor-audio',
              test: /[\\/]node_modules[\\/](?:tone|standardized-audio-context|zzfx)[\\/]/,
              priority: 30,
            },
            {
              name: 'vendor-viz',
              test: /[\\/]node_modules[\\/](?:d3-(?!force|zoom|transition|drag|quadtree|timer|dispatch)[^\\/]+|gsap|xstate|zustand)[\\/]/,
              priority: 25,
            },
            {
              // Only the ink graph of the debug view lays out and zooms, so players do not download it.
              // After vendor-viz, which keeps the packages both need.
              name: 'vendor-graph',
              test: /[\\/]node_modules[\\/]d3-(?:force|zoom|transition|drag|quadtree|timer|dispatch)[\\/]/,
              priority: 24,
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
