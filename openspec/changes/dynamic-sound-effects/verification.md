# Verification

Replace each planned check with a real test before closing its bead.

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Passage and hall | `tests/unit/audio/dynamicEffects.test.ts`: a passage is short and close, a hall long and late | Collex-qkuh | Passed 2026-12-30 |
| White Zone and finale | `tests/unit/audio/dynamicEffects.test.ts`: white Zones are almost dry and cold, the finale is wide | Collex-qkuh | Passed 2026-12-30 |
| Near and far | `tests/unit/audio/dynamicEffects.test.ts`: a distant sound is wetter than a near one | Collex-qkuh | Passed 2026-12-30 |
| Low health | `tests/unit/audio/dynamicEffects.test.ts`: it closes with falling health, never below the limit, and opens with healing | Collex-qkuh | Passed 2026-12-30 |
| Menu and halt | `tests/unit/audio/dynamicEffects.test.ts`: a menu and a halt muffle the world | Collex-qkuh | Passed 2026-12-30 |
| Last blow | `tests/unit/audio/dynamicEffects.test.ts`: the last blow on a boss opens it, also with low health | Collex-qkuh | Passed 2026-12-30 |
| Friction | `tests/unit/audio/dynamicEffects.test.ts`: the phaser grows with Friction and stays below the limit | Collex-qkuh | Passed 2026-12-30 |
| Sweep | `tests/unit/audio/dynamicEffects.test.ts`: a sweep rises and falls without a step and is gone at its end | Collex-qkuh | Passed 2026-12-30 |
| Failing signal | `tests/unit/audio/dynamicEffects.test.ts`: only Zones with a failing signal echo every sound a little | Collex-qkuh | Passed 2026-12-30 |
| Warnings and voices | `tests/unit/audio/dynamicEffects.test.ts`: warnings, voices and the interface never pass the effects | Collex-qkuh | Passed 2026-12-30 |
| Lowest tier | `tests/unit/audio/dynamicEffects.test.ts`: the lowest tier has no effects, the low one no phaser | Collex-qkuh | Passed 2026-12-30 |
| Calm settings | `tests/unit/audio/dynamicEffects.test.ts`: with calm settings nothing sweeps, and the broken echo is half as loud | Collex-qkuh | Passed 2026-12-30 |
| Seen and heard together | `tests/unit/level/faultSounds.test.ts`: a short circuit is heard in the picture where it appears, at its place | Collex-qkuh | Passed 2026-12-30 |
| Never a crowd | `tests/unit/level/faultSounds.test.ts`: far places are silent, and two sounds never start within the limit | Collex-qkuh | Passed 2026-12-30 |
| Nothing to see, nothing to hear | `tests/unit/level/faultSounds.test.ts`: with calm settings the picture shows none, so none is heard; a jump in time is silent | Collex-qkuh | Passed 2026-12-30 |

Open, no test yet:

- Behind a wall
- Warning in a fight
- No click
- Fixed number of nodes
- Cost
