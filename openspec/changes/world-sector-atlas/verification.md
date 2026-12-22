# Verification: `world-sector-atlas`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mutual exclusion between M and N overlays | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.1 | Vitest passed 2026-12-22 |
| Quick trigger from minimap to World Sector Atlas | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.2 | Vitest passed 2026-12-22 |
| Complete node census | Planned check in `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Pending |
| Zone and Outpost card telemetry | Planned check in `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Pending |
| Active zone via URL parameter | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.3 | Vitest passed 2026-12-22 |
| Deploy to a Sector III zone | `tests/unit/hud/worldMap.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 781e7313 — maps Sector index to the expected scene id · generates valid deployment URLs for all 5 Outposts and 16 Zones |
| Input captured while atlas open | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.4 | Vitest passed 2026-12-22 |
