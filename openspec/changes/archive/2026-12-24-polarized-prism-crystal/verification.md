# Verification for polarized-prism-crystal

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| One set for floor and walls | `tests/unit/view/prismCrystal.test.ts` | Collex-dql | Vitest passed 2026-12-24 (working tree on 170794d1) |
| Seamless and small | `tests/unit/view/prismCrystal.test.ts` | Collex-dql | Vitest passed 2026-12-24 (working tree on 170794d1) — 230,398 bytes instead of 706,214; the whole set measures at most 2.1, a cut that does not repeat above 5 |
| Chevrons only on walls | `tests/unit/view/prismCrystal.test.ts` | Collex-dql | Vitest passed 2026-12-24 (working tree on 170794d1) |
| Chevrons stand still | `tests/unit/view/prismCrystal.test.ts` | Collex-dql | Vitest passed 2026-12-24 (working tree on 170794d1) |
| Warnings stay readable | `tests/browser/markerContrast.browser.test.ts` | Collex-dql | Chromium passed 2026-12-24 (working tree on 170794d1) — measured floor colours 0x962f2b and 0xd25443, every marker at least 3 to 1 |
| The mask is loaded and released with the set | `tests/unit/view/prismCrystal.test.ts` | Collex-dql | Vitest passed 2026-12-24 (working tree on 170794d1) |

Pictures: `review/2026-12-24-textures/prism/` (before and after from three cameras on WebGL 2, attack warnings, a fight, loot, the four maps). Draw calls (102 and 104) and triangles are the same before and after. WebGPU was started with software rendering only: no error, 102 draw calls.
