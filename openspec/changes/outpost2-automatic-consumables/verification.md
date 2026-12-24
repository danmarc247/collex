# Verification: outpost2-automatic-consumables

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Hub operator interaction and restock tier progression | `tests/unit/sim/act2FoundryHazards.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Consumable without an effect of its own | `tests/unit/sim/foundryConsumables.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Restock tier text | `tests/unit/hud/merchantRestockTier.test.ts`, `tests/browser/hubServices.browser.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| A coolant vial prevents overheating | `tests/unit/sim/foundryConsumables.test.ts`, `tests/unit/game/reviewJumps.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Cleats on a ferrofluid pool | `tests/unit/sim/foundryConsumables.test.ts`, `tests/unit/game/reviewJumps.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| Nothing is used without need | `tests/unit/sim/foundryConsumables.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |
| The counter explains the items | `tests/browser/hubServices.browser.test.ts` | Collex-dj1g | Vitest passed 2026-12-24 (working tree on 6a32afdd) |

Look and sound: Debug → REVIEW `field-supplies`, not yet judged by eye or ear.
