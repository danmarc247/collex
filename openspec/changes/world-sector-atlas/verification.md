# Verification: `world-sector-atlas`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mutual exclusion between M and N overlays | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.1 | Vitest passed 2026-12-22 |
| Quick trigger from minimap to World Sector Atlas | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.2 | Vitest passed 2026-12-22 |
| Complete node census | `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 29809a55 — the atlas has five sector columns, five outposts and sixteen distinct zone buttons |
| Zone and Outpost card telemetry | `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 29809a55 — all atlas cards retain their registry details with dev unlock true · all atlas cards retain their registry details with dev unlock false |
| Active zone via URL parameter | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.3 | Vitest passed 2026-12-22 |
| Deploy to a Sector III zone | `tests/unit/hud/worldMap.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 781e7313 — maps Sector index to the expected scene id · generates valid deployment URLs for all 5 Outposts and 16 Zones |
| Input captured while atlas open | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.4 | Vitest passed 2026-12-22 |

Owner review 4 on 23 December 2026 — Approved. Keep radar, local map and world atlas.
