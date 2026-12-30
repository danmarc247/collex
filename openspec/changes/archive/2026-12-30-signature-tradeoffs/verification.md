# Verification

Gameplay tests for every scenario. Run on 2026-12-30: `npx vitest run <file> --maxWorkers=4`, browser files with `vitest.browser.config.ts` (WebGL 2).

## ARPG proposal coverage

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Mirror Strike Hammer | `tests/unit/sim/collisionAntiStuck.test.ts`, `tests/unit/sim/relicEffects.test.ts`, `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Quick Recharge Gloves | `tests/unit/sim/simCorrectnessRegressions.test.ts`, `tests/unit/sim/relicEffects.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Emergency Shield Vest | `tests/unit/sim/relicEffects.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Returning Shot Visor | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| A Returning Shot Visor from an older save | `tests/unit/sim/tradeoffLimits.test.ts`: "an old save: a Returning Shot Visor from before the change keeps its rolls and returns shots" | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| Three bosses, three relics | `tests/unit/items/signatureDrops.test.ts`: "two relics per boss in Sector I, one in Sectors II to V, on real bases with effects of their own" | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| Trophy and relic | `tests/unit/sim/signatureDrop.test.ts`: "the boss of %s pays its own relic at a full chance"; `tests/unit/sim/sectorFiveRelics.test.ts`: "Zone trophies" | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| Comparing a conversion against a calibrated weapon | `tests/unit/hud/relicTradeoffs.test.ts`: "%s against a calibrated peer: gain, cost and the displaced effect"; `tests/browser/relicComparison.browser.test.ts`: "Undertow Hammer against a calibrated pole-cannon" at 1280 x 720 and 1920 x 1080 | Collex-8lff.3 | Passed 2026-12-30 |
| Signature effects in play | `tests/unit/sim/tradeoffRelics.test.ts`: "one half-strength echo occurs 42 ticks later and no echo follows it" | Collex-8lff.6 | Passed 2026-12-30 |
| One return | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Sick decoy | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Nothing to carry | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Third strike | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Out of energy | `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Leaving a Zone | same file: "nothing pending survives: no echo, no decoy, no returning shot, no counted strike"; `tests/unit/sim/tradeoffRelics.test.ts` | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| No universal upgrade | `tests/unit/sim/relicEnvelope.test.ts` | Collex-8lff | Passed 2026-12-30 |
| Two affixes | `tests/unit/hud/relicTradeoffs.test.ts`: "%s drops with exactly two, its pair first" | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| Marks without colour | `tests/unit/fx/sectorRelicCue.test.ts`; `tests/browser/sectorRelicCues.browser.test.ts` | Collex-8lff | Passed 2026-12-30 2026-12-30 |
| Signs of the decoy | `tests/unit/fx/decoys.test.ts`: "each ailment of a decoy adds a sign of its own shape over its head, so colour is not needed" | Collex-8lff | Passed 2026-12-30 2026-12-30 |

Checked beyond the scenarios:

- Returning Shot Visor, One return: `tests/unit/sim/tradeoffRelics.test.ts`: "each pass deals 70 % damage: once on the way out, once on the way back", "a shot comes back once and ends at the player", "a returning shot is no weapon hit: no other relic, no second return" Passed 2026-12-30 2026-12-30
- Sick decoy, Nothing to carry: `tests/unit/sim/tradeoffRelics.test.ts`: "an enemy at the decoy catches them for the time that is left; the player keeps them", "catching a second ailment from the decoy sets off no combo", "no ailment, no decoy; a new dodge replaces the old one" Passed 2026-12-30 2026-12-30
- Third strike, Out of energy: same file: "only the third strike pulls normal enemies within 5 m by 2 m; elites and turrets stay", "each strike costs energy; a strike that cannot pay still lands but does not count" Passed 2026-12-30 2026-12-30
- Own sounds: `tests/unit/audio/relicSounds.test.ts` Passed 2026-12-30 2026-12-30
- REVIEW jumps `relics-return`, `relics-pull`: `tests/unit/game/reviewJumps.test.ts` Passed 2026-12-30 2026-12-30

## Runtime acceptance

- Damage caps: Verification `tests/unit/sim/tradeoffLimits.test.ts`: "damage cap: the echo of a combo that scales with health stays below half the limit for bosses"; Evidence Collex-8lff; undefined Passed 2026-12-30 2026-12-30
- Cooldown carryover: Verification same file: "cooldown carryover: putting a relic on and off readies no skill and gives no energy"; Evidence Collex-8lff; undefined Passed 2026-12-30 2026-12-30
- Item persistence: Verification same file: "item persistence: all four survive a save, and nothing pending does", "an old save: a Returning Shot Visor from before the change keeps its rolls and returns shots"; Evidence Collex-8lff; undefined Passed 2026-12-30 2026-12-30
- No universal upgrade: Verification `tests/unit/sim/relicEnvelope.test.ts`; full tables in `design.md`; Evidence Collex-8lff; undefined Passed 2026-12-30 2026-12-30

## Further scenarios

## Scenarios of changed requirements

