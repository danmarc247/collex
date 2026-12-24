---
name: deploy-hosting
description: Use when publishing the game or changing how it is built for the web - GitHub Pages deployment, base path, caching, compression, response headers, download limits - or when something works locally but not on the published site.
---

# Deployment and hosting

Target and public URL are set in `GAME.md`. Default for a personal game: GitHub Pages, deployed by a GitHub Actions workflow. The workflow itself was not run in testing.

## GitHub Pages facts (checked 18 Dec 2026)

- Published site at most 1 GB; soft limit of 100 GB bandwidth per month; a deployment must finish within 10 minutes.
- On the free plan the repository must be public.
- Not meant for running a business or online shop. A personal game is fine.
- Response headers cannot be customized. Consequences:
  - No cross-origin isolation, so no shared memory between threads. The worker pattern in `performance-budgets` uses transferred buffers and does not need it.
  - Cache lifetime is the host's choice. Long-term caching comes from the offline shell instead (skill `desktop-offline`), if `GAME.md` enables it.
- Keep single files well under 100 MB; split large levels into streamed parts.

## Build settings

```ts
// vite.config.ts
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',          // '/<repo-name>/' for a project site
  build: { target: 'esnext' },
});
```

- Every asset URL in code goes through `import.meta.env.BASE_URL` or is imported, never written as an absolute `/assets/...` path. This is the usual reason a game works locally and shows a blank page on the published site.
- File names carry content hashes (Vite does this for imported files; the asset pipeline does it for `public/assets/`), so a new deploy never serves stale files.
- A real `favicon` avoids a console error that would fail the e2e check.

## Workflow outline

`.github/workflows/deploy.yml`, on push to `main`:

1. `actions/checkout`, `actions/setup-node` (Node 26 or newer), `npm ci`.
2. `npm run verify`.
3. `BASE_PATH=/<repo-name>/ npm run build`.
4. `actions/upload-pages-artifact` with `dist/`, then `actions/deploy-pages`.

Permissions for the deploy job: `pages: write`, `id-token: write`. Pin actions to a release tag. PR builds run steps 1 to 3 only and upload `dist/` and `review/` as artifacts.

## After each deploy

One Playwright smoke test against the public URL: the page loads, `window.__game.ready` becomes true with `?test=1&forceWebGL=1`, no console errors, no failed requests. Run it as the last workflow step.

## Compression and size

- Text files (JS, JSON, glTF JSON) are normally compressed in transit by the host; confirm once in the browser's network panel. GLB with Meshopt and WebP or KTX2 textures is already compact; do not zip assets. Exception: the build packs `assets/characters/anim_*.glb` with gzip under the same name, because they are mostly JSON; `src/engine/assets/packedGltf.ts` unpacks them.
- Check what actually ships with the bundle breakdown (skill `performance-budgets`) and by listing `dist/` sorted by size in the PR.

## Own server instead

Choose it in `GAME.md` only when a requirement needs it: custom headers (shared memory threads), a multiplayer server, or private hosting. Then the static files are served by the same Node process as the game server or by any static file server that can set headers, with:

- `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` only if threads with shared memory are used;
- `Cache-Control: public, max-age=31536000, immutable` for hashed files and `no-cache` for `index.html`;
- compression for text types.

## Rules

- No runtime requests to other hosts: fonts, scripts, assets and data are all served from the game's own origin.
- Secrets never enter the client bundle. Anything in `import.meta.env` that starts with `VITE_` is public.
- A deploy that fails its smoke test is rolled back by re-running the previous successful workflow run.
