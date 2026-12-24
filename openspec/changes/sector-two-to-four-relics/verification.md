# Verification for sector-two-to-four-relics

Chromium runs use WebGL 2. Not checked: WebGPU by eye, and the feel of the relics in play; both belong to the owner check in Debug → REVIEW `sector-relics`.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Nine bosses, nine relics | `tests/unit/items/signatureDrops.test.ts`, `tests/unit/items/itemWording.test.ts` | Collex-7nnw.1 | Vitest passed 2026-12-23 |
| A boss pays its relic | `tests/unit/sim/signatureDrop.test.ts` | Collex-7nnw.1 | Vitest passed 2026-12-23: all nine bosses in the running game |
| Every relic acts | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.5 | Vitest passed 2026-12-23: nine events with the relic, none without |
| Clean Acquittal | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.2 | Vitest passed 2026-12-23 |
| Opposite Poles | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.2 | Vitest passed 2026-12-23; an elite stays where it is |
| Overflow Valve | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.2 | Vitest passed 2026-12-23; also: an ailment that was passed on is not passed on again |
| Ultraviolet Reserve | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.3 | Vitest passed 2026-12-23; the test checks "less than the first hit", not exactly half |
| Three-Party Accord | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.3 | Vitest passed 2026-12-23 |
| Return Angle | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.3 | Vitest passed 2026-12-23 |
| Blank Allowance | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.4 | Vitest passed 2026-12-23 |
| Plotted Course | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.4 | Vitest passed 2026-12-23 |
| Frost Escrow | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.4 | Vitest passed 2026-12-23 |
| One action, one effect | `tests/unit/sim/sectorRelics.test.ts` | Collex-7nnw.5 | Vitest passed 2026-12-23: each effect alone, and all nine in a burning pack of 24 |

Floor marks (Collex-7nnw.6): `tests/unit/fx/sectorRelicCue.test.ts` (nine different shapes without colour and motion) passed 2026-12-23, `tests/browser/sectorRelicCues.browser.test.ts` passed in Chromium 2026-12-23. REVIEW jump (Collex-7nnw.7): `tests/unit/game/reviewJumps.test.ts` passed 2026-12-23. Pictures: `review/2026-12-23-relics/marks.png` and `reduced-motion.png`.

The measurements (templates with and without the relics, finale with and without the fissure) are in `design.md`.
