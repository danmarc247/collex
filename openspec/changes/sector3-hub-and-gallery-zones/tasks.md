# Tasks: Sector III Hub and Gallery Zones

## 1. Simulation & Zone Logic (`src/sim/`)
- [x] 1.1 Define `hub_gallery` zone parameters, re-arming terminals, and portal anchors in `src/sim/zones/hubGallery.ts`.
- [x] 1.2 Implement `bloom_gallery` zone layout, flora-optic foliage generators, and color grading in `src/sim/zones/opticZones.ts`.
- [x] 1.3 Implement `triptych_monolith` alignment monoliths and synchronized light-wall gate logic in `src/sim/zones/opticZones.ts`.
- [x] 1.4 Implement `polarized_prism` rotating crystal prisms and deterministic raycast laser beam hazards in `src/sim/systems/laserPrism.ts`.
- [x] 1.5 Wire Sector III zone transitions and spawn directors into `src/sim/systems/flow.ts` and `src/sim/create.ts`.

## 2. Rendering & View Systems (`src/game/view/`)
- [x] 2.1 Build Outpost Hub `hub_gallery` landmark meshes and portal UI terminals in `src/game/view/zones/hubGalleryView.ts`.
- [x] 2.2 Implement mirror-floor reflective PBR materials (`roughness: 0.05`, `metalness: 0.95`) for `polarized_prism` in `src/game/view/zones/galleryOpticView.ts`.
- [x] 2.3 Implement TSL crystal refraction nodes and laser beam render meshes with WebGL 2 fallback in `src/game/view/zones/galleryOpticView.ts`.

## 3. Scenario Tests & Verification
- [x] 3.1 Write unit tests in `tests/unit/sim/sector3.test.ts` covering hub initialization, triptych light walls, and laser hazard calculations.
- [x] 3.2 Write browser tests in `tests/browser/sector3.browser.test.ts` verifying mirror reflections, laser beam hazards, and `?forceWebGL=1` boot.
- [ ] 3.3 Run `npm run verify`, capture verification screenshots of Sector III zones, and reconcile `verification.md`.

## 4. Live Integration
- [x] 4.1 Deploy, descend and hub paths build the requested Sector III level and step its mechanics (`tests/unit/sim/sector3Live.test.ts`).
- [x] 4.2 Mount the hub and zone views on the level and keep Sector II content out of gallery zones (`tests/browser/sector3Live.browser.test.ts`).
- [x] 4.3 Owner sign-off on the look of the hub and the three zones. (owner approved current visuals 2026-12-22, Collex-qy1a)
