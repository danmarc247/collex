# Verification for drafting-vellum-surface

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One set for floor and walls | `tests/unit/view/draftingVellum.test.ts` | Collex-0ei | Vitest passed 2026-12-24 — One set for floor and walls |
| Seamless and small | `tests/unit/view/draftingVellum.test.ts` | Collex-0ei | Vitest passed 2026-12-24 — Seamless and small |
| Arcs are no warnings | `tests/unit/view/draftingVellum.test.ts` | Collex-0ei | Vitest passed 2026-12-24 — Arcs are no warnings |
| Warnings stay readable | `tests/browser/markerContrast.browser.test.ts` | Collex-0ei | Vitest Chromium passed 2026-12-24 — grounds `vellum floor` and `crimson ink on vellum` |
| The sheet stays white | `tests/unit/view/draftingVellum.test.ts` | Collex-0ei | Vitest passed 2026-12-24 — The sheet stays white |

Pictures: `review/2026-12-24-textures/vellum/`. Same seed, step and camera before and after on WebGL 2. Draw calls stay at 101 (Zone), 49 (Outpost IV) and 108 and 109 (two moments of a fight).
