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
| Behind a wall | `tests/browser/soundEffects.browser.test.ts`: an explosion behind a wall is darker than the same one in the open (rendered: share above 2 kHz 18.4 dB less, centroid 400 to 304 Hz) | Collex-qkuh | Passed 2026-12-30 |
| No click | `tests/browser/soundEffects.browser.test.ts`: menu, health and sweeps change under a tone of 220 and 1000 Hz; no sample step above 1.004 of what the tone makes at its level | Collex-qkuh | Passed 2026-12-30 |
| Fixed number of nodes | `tests/browser/soundEffects.browser.test.ts`: a thousand sounds leave 230 shared nodes and 405 connections as they were | Collex-qkuh | Passed 2026-12-30 |
| Warning in a fight | `tests/browser/soundFight.browser.test.ts`: one shared filter takes the octave of the warning out of everything else while it sounds; 13 warnings stand 3.5 to 10.3 dB above a fight of 60 sounds a second (before: -12.2 to +0.4 dB) | Collex-ki12 | Passed 2026-12-30 |
| Cost | `tests/browser/soundCost.browser.test.ts`: over `minimal`, three runs: `low` 0.6 to 1.1 %, `mid` 1.3 to 1.6 %, `high` 1.3 to 1.4 % of a core | Collex-qkuh | Passed 2026-12-30 |

## 1 January 2027

REVIEW → effect-states renders an isolated high-tier mix on demand. Pick a starting point and press Play. Each state lasts three seconds. The recording uses the generated shot and explosion for controlled comparison, then steam, sparks, the short circuit and a dry warning. The selected place, listener, health, boss events and mix drive the real effect graph. The review uses an offline compressor with no music, no ambience and no recorded variants. Nothing in the live mix changed.

The 57 s stereo export is review/2027-01-01/effects/states.ogg with states.txt for the time index. All 19 segments have nonzero peaks below clipping. Seven browser checks passed across effectReview, soundEffects and soundFight, including the 3 dB warning margin test.
