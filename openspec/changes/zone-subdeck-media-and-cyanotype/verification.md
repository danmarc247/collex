# Verification Traceability: zone-subdeck-media-and-cyanotype

Planned test targets:
- Unit suite: `subdeckMedia.test.ts`, `cyanotypeVault.test.ts`, `zoneProgression.test.ts`
- Browser suite: `subdeckMedia.browser.test.ts`, `cyanotypeVault.browser.test.ts`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Caustic floor optical interference inflicts rhythmic heat buildup | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending implementation |
| UV photogram sweep inflicts shadow-lock status when unshielded | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending implementation |
| Cellular Scraper executes scan-and-lash attack pattern deterministically | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending implementation |
| The Photosensitive Deacon cycles photonic shield phases | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending implementation |
| Zone completion grants transition key and rolls loot table deterministically | Planned check in `tests/unit/sim/sector1CoreLoop.test.ts` | Collex-lmux | Pending implementation |

## Additional checks outside the current scenarios

- Subdeck media caustic shaders render correctly under WebGL 2 fallback — Planned browser test (subdeckMedia) — TBD — Pending implementation
- Cyanotype vault photogram glow renders correctly with TSL — Planned browser test (cyanotypeVault) — TBD — Pending implementation
- HUD displays optical heat and shadow-lock status correctly — Planned unit test (subdeckMedia) — TBD — Pending implementation
- Deterministic seed produces identical enemy spawns across zones — Planned unit test (zoneProgression) — TBD — Pending implementation
- Complete zone traversal passes all verification checks — npm run verify — TBD — Pending implementation
