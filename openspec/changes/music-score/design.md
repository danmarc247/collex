## Decision: who makes the audio

| Option | What it means | Fits `GAME.md` today |
|---|---|---|
| A. Owner supplies stems (proposed) | Code and tests ship; `public/music/` stays empty until the owner drops files named as in the spec | yes |
| B. Agents generate placeholder stems with Tone.js | A build script renders short seeded loops per slot to `public/music/` | no: needs the owner to change `GAME.md` ("Out of scope: Music") and the manifest policy |
| C. Sourced packs | Only sources in `assets-sourcing` that list music; today the skill names Tone.js only | not available |

Proposed: A. With A the game is silent until files exist, and every scenario below is testable with fake buffers.

## Decision: stems against whole tracks

Two stems of equal length started on the same context time stay in phase for any loop length, and the crossfade between calm and combat is then only a gain change of 1.5 s, with no beat-matching code. A single track per state would need bar-aligned switching. Cost: twice the memory (see the budget in the spec).

## State table

| State | Condition (checked in this order) | calm stem | combat stem | boss stem |
|---|---|---|---|---|
| silent | no unlock yet, or collapse running or later, or no files | 0 | 0 | 0 |
| boss | a boss kind awake within 30 m | 0 | 0 | 1 |
| combat | combat level held at or above 0.35 for 0.5 s, until below 0.15 for 3 s | 0.3 | 1 | 0 |
| calm | otherwise in a sector | 1 | 0 | 0 |
| hub | scene is a hub | 1 (hub stem) | 0 | 0 |
| title | flow state is title | 1 (title stem) | 0 | 0 |

Gains are targets; the crossfade is 1.5 s for calm and combat, 2.5 s into the boss, 4 s out of it.
