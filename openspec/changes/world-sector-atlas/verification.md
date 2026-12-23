# Verification: `world-sector-atlas`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mutual exclusion between M and N overlays | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.1 | Vitest passed 2026-12-23 at 455f43f9 |
| Quick trigger from minimap to World Sector Atlas | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.2 | Vitest passed 2026-12-23 at 455f43f9 |
| Complete node census | `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 29809a55 — the atlas has five sector columns, five outposts and sixteen distinct zone buttons |
| Zone and Outpost card telemetry | `tests/browser/worldAtlas.browser.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 29809a55 — all atlas cards retain their registry details with dev unlock true · all atlas cards retain their registry details with dev unlock false |
| Active zone via URL parameter | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.3 | Vitest passed 2026-12-23 at 455f43f9 |
| Deploy to a Sector III zone | `tests/unit/hud/worldMap.test.ts` | Collex-tap | Vitest passed 2026-12-22 at 781e7313 — maps Sector index to the expected scene id · generates valid deployment URLs for all 5 Outposts and 16 Zones |
| Input captured while atlas open | `tests/browser/worldAtlas.browser.test.ts` | Collex-atlas.4 | Vitest passed 2026-12-23 at 455f43f9 |
| Deploy | `tests/browser/worldAtlas.browser.test.ts` | Collex-gisj | PASS 2026-12-23 at 455f43f9. The Tenement command closes the atlas and keeps the address. |
| Other parameters | `tests/unit/hud/worldMap.test.ts` | Collex-gisj | PASS 2026-12-23 at 455f43f9. Deployment preserves seed and forceWebGL. |
| Live gate deployment | `tests/unit/hud/campaignProgress.test.ts`, `tests/browser/worldAtlas.browser.test.ts` | Collex-gisj | PASS 2026-12-23 at 455f43f9. Actual commands started the second Zone from each of Outposts III, IV and V. |
| Unsigned transfer | `tests/unit/hud/campaignProgress.test.ts` | Collex-gisj | PASS 2026-12-23 at 455f43f9. Signed and unsigned saves at Outposts II to IV. |
| Last gate | `tests/unit/hud/campaignProgress.test.ts`, `tests/browser/worldAtlas.browser.test.ts` | Collex-gisj | PASS 2026-12-23 at 455f43f9. The open atlas updated from 89 to 90 knowledge and forwarded the story facts. |

Owner review 4 on 23 December 2026 — Approved. Keep radar, local map and world atlas.

## Regression check on 23 December 2026

At `5bc1fef2`, the combined run passed 556 unit tests in 47 files and 284 Chromium tests in 19 files. This change contributed the following checks.

- `tests/browser/worldAtlas.browser.test.ts`
- `tests/unit/hud/campaignProgress.test.ts`
- `tests/unit/hud/worldMap.test.ts`

Existing review captures include [Radar](../../../docs/engineering/media/decisions/ui_improved_tactical_hud.png), [Local map](../../../docs/engineering/media/decisions/ui_improved_large_map_waypoints.png), [World atlas](../../../docs/engineering/media/atlas-relics.png).
