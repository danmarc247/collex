# asset-gallery-and-library-atlas Specification

## Purpose

Keep the packaged asset catalog and the debug view of runtime dependencies consistent with the game.

## Requirements

### Requirement: asset-gallery-generation
- The build SHALL scan packaged assets via `scripts/build-asset-gallery.mjs` and update `ASSETS_GALLERY.md`.
- It SHALL catalog murals, PBR texture sets, tilesets, characters, weapons, bosses, enemies, landmarks, and props with budgets.

#### Scenario: Generate asset gallery markdown
- **WHEN** `scripts/build-asset-gallery.mjs` runs
- **THEN** `ASSETS_GALLERY.md` is updated with cataloged assets and budgets

### Requirement: debug-atlas-tabs
- In-game Tab Debug Console SHALL provide `ASSET GALLERY` tab (`src/game/hud/debug/assetGalleryTab.ts`).
- In-game Tab Debug Console SHALL provide `LIBRARY LAB` tab (`src/game/hud/debugAtlas.ts`) showing loaded libraries and adapter relationships synchronized with `README.md`.

#### Scenario: Inspect debug atlas tabs
- **WHEN** the Tab Debug Console is opened
- **THEN** `ASSET GALLERY` and `LIBRARY LAB` tabs display loaded assets and libraries
