# Proposal: Asset Gallery and Library Atlas

## Goal
Capture the asset gallery & library architecture visibility decisions by introducing automated asset catalog generation (`scripts/build-asset-gallery.mjs` -> `ASSETS_GALLERY.md`), and in-game Tab Debug Console tabs (`ASSET GALLERY` in `src/game/hud/debug/assetGalleryTab.ts` and `LIBRARIES & GRAPH` in `src/game/hud/debugAtlas.ts`) to inspect loaded libraries, adapter relationships, and packaged assets against budgets.

## Out of Scope
- Modifying `src/` runtime logic outside of the specified debug tabs.
- Implementing non-asset gameplay systems.
- Committing changes or modifying files outside of `openspec/changes/asset-gallery-and-library-atlas/`.

## New Packages / Asset Sources
- None.
