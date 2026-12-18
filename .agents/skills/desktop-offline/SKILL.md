---
name: desktop-offline
description: Use only when GAME.md enables a desktop build (Electron) or offline play (installable web app with a service worker).
---

# Desktop build and offline play

Skip unless `GAME.md` enables one of them. Both wrap the same Vite build; neither changes game code.

## Offline shell (`vite-plugin-pwa@2.0.0`)

Tested: builds and writes a service worker with Vite 8.

```ts
import { VitePWA } from 'vite-plugin-pwa';
VitePWA({
  registerType: 'prompt',
  workbox: { globPatterns: ['**/*.{js,css,html,wasm}'], maximumFileSizeToCacheInBytes: 12_000_000 },
  manifest: { name: '<title>', short_name: '<short>', display: 'fullscreen', icons: [] },
});
```

- Precache code and the `boot` asset tier only. Cache other tiers at runtime as they are first loaded, so the first visit stays small.
- `registerType: 'prompt'`: ask before activating a new version so a running game is not swapped mid-session.
- Add real icons before sharing the game.

## Desktop (`electron@45.8.2`, `electron-vite@6.0.0`, `electron-builder@26.18.0`)

Not launched in testing. `electron-vite@6` declares support for Vite 8. Build one window first and confirm it boots before adding anything else. Code lives in `desktop/` with its own `package.json`.

- The window loads the same web build. Window options: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. No remote content.
- Serve the build through a registered custom protocol instead of `file://`, so `fetch`, WebAssembly and module loading behave as on the web. Read the Electron `protocol` documentation for the current API.
- Keep the `navigator.gpu` check and the WebGL 2 fallback: the desktop build takes the same code path as the browser.
- Saves keep using IndexedDB through the same save code.
- The preload script exposes only what the game needs (for example quit and fullscreen), nothing generic.
- Packaging: `electron-builder` produces installers per platform. Unsigned builds show an operating-system warning on first launch, which is acceptable for a personal game shared with friends.
- Auto-update (`electron-updater@6.8.11`) is optional. Leave it out unless `GAME.md` asks for it.

## Check

- Offline: e2e test loads the game once, switches the browser context offline, reloads, and expects `window.__game.ready`.
- Desktop: a smoke script starts the packaged app with `?test=1` and reads `window.__game.snapshot()`.
