# Design: Dead Code Removal, Test-Only Island Triage & Binary Asset Deduplication

- Delete only files verified with 0 importers across both `src/` and `tests/`.
- For each of the 7 duplicate asset groups, update `src/engine/assets/manifest.ts` / `tilesetProps.ts` / `floorSurfaces.ts` to alias the canonical path before removing the redundant file so `tests/unit/level/tilesetProps.test.ts` and `tests/unit/actors/` stay 100% green.
- Run `gltf-transform optimize` / `meshopt` on `public/assets/characters/anim_medium.glb` and verify `tests/browser/actors.browser.test.ts` passes with identical animation clips.
