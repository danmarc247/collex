# tech-debt-dead-code-and-asset-dedup Specification

## Purpose

TBD - created by archiving change tech-debt-dead-code-and-asset-dedup. Update Purpose after archive.

## Requirements

### Requirement: Zero unreferenced dead TypeScript files in src
The 7 confirmed unreferenced files (`dither.ts`, `lineOfSight.ts`, `ripples.ts`, `characterScreen.ts`, `gobos.ts`, `halos.ts`, `haze.ts`) SHALL be removed without breaking compilation or tests.

#### Scenario: Build and architecture checks remain clean after removing dead files
- **WHEN** the 7 dead files are deleted
- **THEN** `npm run typecheck`, `npm run architecture:check`, `npx biome check src/`, and `npm run build` all pass

### Requirement: Zero exact binary-duplicate assets in public/assets
All 7 SHA-256 duplicate asset groups in `public/assets/` SHALL be consolidated to single canonical files referenced by `manifest.ts` / `tilesetProps.ts`, reducing `public/assets/` size by at least `2.0 MB`.

#### Scenario: Asset deduplication preserves all tileset and actor validation checks
- **WHEN** duplicate binaries are removed and aliases updated
- **THEN** `tests/unit/level/tilesetProps.test.ts` and `tests/unit/actors/` pass with zero missing asset paths and zero duplicate SHA-256 hashes
