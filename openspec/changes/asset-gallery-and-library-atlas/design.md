# Design: Asset Gallery and Library Atlas

## Skills & Systems
- Skills: `spec-workflow`, `verify-game`, `performance-budgets`, `content-standards`.
- Systems: `src/game/hud/debug/assetGalleryTab.ts`, `src/game/hud/debugAtlas.ts`, `scripts/build-asset-gallery.mjs`.

## Architecture Decisions
- `scripts/build-asset-gallery.mjs` scans packaged assets and outputs `ASSETS_GALLERY.md` cataloging murals, PBR texture sets, tilesets, characters, weapons, bosses, enemies, landmarks, and props with triangle, texture, and size budgets.
- In-game Tab Debug Console exposes `ASSET GALLERY` and `LIBRARIES & GRAPH` tabs synchronized with `README.md`.
