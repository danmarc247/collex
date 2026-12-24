# Verification: sodium-heat-fairness

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Thermal heat accumulation in sodium lightbox | `tests/unit/sim/act2FoundryHazards.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| Vents and pools stay dangerous | `tests/unit/sim/sodiumHeat.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| The pylon cools the rig | `tests/unit/sim/sodiumHeat.test.ts`, `tests/unit/game/deathHint.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| One minute on one spot | `tests/unit/sim/sodiumHeat.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| Heat still matters in a long fight | `tests/unit/sim/sodiumHeat.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| An overheated rig recovers | `tests/unit/sim/sodiumHeat.test.ts`, `tests/unit/game/deathHint.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| Warning in time | `tests/unit/sim/sodiumHeat.test.ts`, `tests/unit/game/reviewJumps.test.ts`, `tests/unit/audio/soundCoverage.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| Warning after cooling down | `tests/unit/sim/sodiumHeat.test.ts` | Collex-twov | Vitest passed 2026-12-24 |
| Heat meter in words | `tests/browser/heatRail.browser.test.ts` | Collex-twov | Vitest Chromium passed 2026-12-24 |
| Counts in the field | `tests/browser/heatRail.browser.test.ts` | Collex-2d52 | Vitest Chromium passed 2026-12-24 |
| Nothing to count | `tests/browser/heatRail.browser.test.ts` | Collex-2d52 | Vitest Chromium passed 2026-12-24 |
