# Tasks: Installment III Hub and Gallery Zones

## 1. Simulation & Zone Logic (`src/sim/`)
- [ ] 1.1 Define `hub_gallery` zone parameters, re-arming terminals, and portal anchors in `src/sim/zones/hubGallery.ts`.
- [ ] 1.2 Implement `bloom_gallery` zone layout, flora-optic foliage generators, and color grading in `src/sim/zones/opticZones.ts`.
- [ ] 1.3 Implement `triptych_monolith` alignment monoliths and synchronized light-wall gate logic in `src/sim/zones/opticZones.ts`.
- [ ] 1.4 Implement `polarized_prism` rotating crystal prisms and deterministic raycast laser beam hazards in `src/sim/systems/laserPrism.ts`.
- [ ] 1.5 Wire Installment III zone transitions and spawn directors into `src/sim/systems/flow.ts` and `src/sim/create.ts`.

## 2. Rendering & View Systems (`src/game/view/`)
- [ ] 2.1 Build Outpost Hub `hub_gallery` landmark meshes and portal UI terminals in `src/game/view/zones/hubGalleryView.ts`.
- [ ] 2.2 Implement mirror-floor reflective PBR materials (`roughness: 0.05`, `metalness: 0.95`) for `polarized_prism` in `src/game/view/zones/galleryOpticView.ts`.
- [ ] 2.3 Implement TSL crystal refraction nodes and laser beam render meshes with WebGL 2 fallback in `src/game/view/zones/galleryOpticView.ts`.

## 3. Scenario Tests & Verification
- [ ] 3.1 Write unit tests in `tests/unit/sim/installment3.test.ts` covering hub initialization, triptych light walls, and laser hazard calculations.
- [ ] 3.2 Write browser tests in `tests/browser/installment3.browser.test.ts` verifying mirror reflections, laser beam hazards, and `?forceWebGL=1` boot.
- [ ] 3.3 Run `npm run verify`, capture verification screenshots of Installment III zones, and reconcile `verification.md`.
