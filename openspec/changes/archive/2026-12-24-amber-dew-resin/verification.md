# Verification for amber-dew-resin

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One set for floor and walls | `tests/unit/view/amberResin.test.ts` | Collex-f8ue.3 | Vitest passed 2026-12-24 — One set for floor and walls |
| Seamless and small | `tests/unit/view/amberResin.test.ts` | Collex-f8ue.2 | Vitest passed 2026-12-24 — Seamless and small; 380,528 bytes |
| Gold is an accent | `tests/unit/view/amberResin.test.ts` | Collex-f8ue.2 | Vitest passed 2026-12-24 — Gold is an accent |
| Drops shine, resin does not | `tests/unit/view/amberResin.test.ts` | Collex-f8ue.2 | Vitest passed 2026-12-24 — Drops shine, resin does not |
| The floor stands still | `tests/unit/view/amberResin.test.ts` | Collex-f8ue.2 | Vitest passed 2026-12-24 — The floor stands still |
| Warnings stay readable | `tests/browser/markerContrast.browser.test.ts` | Collex-f8ue.4 | Vitest Chromium passed 2026-12-24 — grounds `resin floor` and `resin drops under a lamp` |
| No extra draw calls | `tests/browser/levelView.browser.test.ts` and the pictures below | Collex-f8ue.5 | Vitest Chromium passed 2026-12-24 — the counters of a level stay in budget; equality measured with the pictures |

Pictures: `review/2026-12-24-textures/amber/`. Same seed, step and camera before and after on WebGL 2. Draw calls and triangles are equal in all seven views: play 90, hero 87, top 92, low 213, fight 105, 101 and 100.
