# Verification

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Contact on the step of the damage | `tests/unit/actors/heroMotion/motion.test.ts`: "blow %i at %i %% attack speed …" (three blows at 0, 35 and 90 %); `tests/unit/actors/heroMotion/phases.test.ts`: at most one step off for every weapon from -40 to 200 % | Collex-p2vi.1 | Passed 2026-12-30 |
| Attack and dash answer at once | `tests/unit/actors/heroMotion/motion.test.ts`: "an attack and a dash show in the next frame while standing / running" | Collex-p2vi.1 | Passed 2026-12-30 |
| Planted feet | `tests/unit/actors/heroMotion/motion.test.ts`: "a foot on the floor stays where it stands" (run, turn, stop, three blows) | Collex-p2vi.1 | Passed 2026-12-30 |
| Both hands on the grip | `tests/unit/actors/heroMotion/motion.test.ts`: "both hands stay on the hammer"; `tests/browser/actors.browser.test.ts`: "two-handed weapons keep the left hand on the fore-grip" | Collex-p2vi.1 | Passed 2026-12-30 |
| Start, stop and turn | `tests/unit/actors/heroMotion/motion.test.ts`: "leans into a start, sits back in a stop, and the hammer arrives last", "the chest turns after the figure" | Collex-p2vi.1 | Passed 2026-12-30 |
| Antennas trail | `tests/unit/actors/heroMotion/trail.test.ts`, two tests | Collex-p2vi.2 | Passed 2026-12-30 |
| Calm figure | `tests/unit/actors/heroMotion/motion.test.ts`: "stands still, and still strikes" | Collex-p2vi.1 | Passed 2026-12-30 |
| Step into the blow | `tests/unit/actors/heroMotion/standin.test.ts`: "a standin steps into its blow on a planted rear foot" | Collex-p2vi.3 | Passed 2026-12-30 |
| Light hit in a crowd | `tests/unit/actors/heroMotion/standin.test.ts`: "a light hit turns the chest at once and lets go within a second" | Collex-p2vi.3 | Passed 2026-12-30 |
| No two alike | `tests/unit/actors/heroMotion/standin.test.ts`: "two seeds walk differently, one seed always the same" | Collex-p2vi.3 | Passed 2026-12-30 |
| Hammer clear of the body | `tests/unit/actors/heroMotion/readable.test.ts`: eight headings on the picture of the play camera | Collex-p2vi.1 | Passed 2026-12-30 |
| Knees before the upper body | `tests/unit/actors/heroMotion/buckle.test.ts`: "hit from the front / back / left / right: knees, then a moment on them, then the rest" | Collex-p2vi.1 | Passed 2026-12-30 |
| Hips against shoulders | `tests/unit/actors/heroMotion/buckle.test.ts`: "turns the shoulders against the hips and sags as a foot lands" | Collex-p2vi.1 | Passed 2026-12-30 |
| Spine in the gallop | `tests/unit/actors/houndClips.test.ts`: "bends its back in the gallop and keeps its head level" | Collex-p2vi | Passed 2026-12-30 |
| Gather and land | `tests/unit/actors/houndClips.test.ts`: "gathers low before the pounce and lands on its forelegs" | Collex-p2vi | Passed 2026-12-30 |
| Contact of the stick on the step of the damage | `tests/unit/actors/heroMotion/arms.test.ts`: "blow %i of the stick at %i %% attack speed …" (three blows at 0, 35 and 90 %) | Collex-p2vi.1 | Passed 2026-12-30 |
| On the target when the shot leaves | `tests/unit/actors/heroMotion/arms.test.ts`: "the %s at %i %% attack speed points at the target when it fires, and is thrown up after it" | Collex-p2vi.1 | Passed 2026-12-30 |
| Left hand on the fore-grip | `tests/unit/actors/heroMotion/arms.test.ts`: "both hands stay on the rifle / shotgun while K-04 runs, turns, stops and fires" | Collex-p2vi.1 | Passed 2026-12-30 |
| Every weapon has its own stance | `tests/unit/actors/heroMotion/arms.test.ts`: "no two weapons are held alike" | Collex-p2vi.1 | Passed 2026-12-30 |
| A sound for every foot that lands | `tests/unit/actors/heroMotion/arms.test.ts`: "tells every foot in turn …"; `tests/unit/game/drawnSteps.test.ts` | Collex-p2vi.1 | Passed 2026-12-30, not judged by ear |
| A sharp turn to the left | `tests/unit/actors/heroMotion/readable.test.ts`: "it goes round in front of the body in a turn to the left" (at most 2 pictures hidden, 6 before) | Collex-p2vi.1 | Passed 2026-12-30 |
| Feet of a boss hold | `tests/unit/actors/bossWeight.test.ts`, all six; `tests/browser/actorReview.browser.test.ts`: "boss_… keeps its feet and has its clips" | Collex-p2vi | Passed 2026-12-30 |
| The blow comes out of the floor | `tests/unit/actors/bossWeight.test.ts`: "the pelvis goes ahead before the arm …", all six; `tests/unit/actors/bossMotion.test.ts` keeps the hit moments of the clips | Collex-p2vi | Passed 2026-12-30 |
| Hips lead a turn | `tests/unit/actors/bossWeight.test.ts`: "the pelvis turns before the chest, and the head looks ahead", all six | Collex-p2vi | Passed 2026-12-30 |
| Never quite still | `tests/unit/actors/bossWeight.test.ts`: "never stands still, unless motion is reduced", all six | Collex-p2vi | Passed 2026-12-30 |
| Each boss by its own movement | `tests/unit/actors/bossWeight.test.ts`: "no two main bosses move alike while they stand" | Collex-p2vi | Passed 2026-12-30 |
| A splash under the drawn foot | `tests/unit/game/wetStep.test.ts`, two tests | Collex-p2vi.1 | Passed 2026-12-30 |
| Main bosses strike differently | `tests/unit/actors/smallerBosses.test.ts`: "the same slam looks different on each main boss …" | Collex-p2vi | Passed 2026-12-30 |
| Smaller bosses stand on their feet | `tests/unit/actors/smallerBosses.test.ts`: "a carrying foot stays in place …", all eleven | Collex-p2vi | Passed 2026-12-30 |
| One habit each | `tests/unit/actors/smallerBosses.test.ts`: "has a habit that its body does not have …", all eleven; "no two smaller bosses move alike" | Collex-p2vi | Passed 2026-12-30 |
| Feet of the new bodies hold | `tests/unit/actors/castMotion.test.ts`: "a foot on the floor goes back exactly as fast …" | Collex-p2vi | Passed 2026-12-30 |
| New bodies strike on the step of the damage | `tests/unit/actors/castMotion.test.ts`: "the arm goes from the coil …", "is drawn back before the hit …" | Collex-p2vi | Passed 2026-12-30 |
| Wrecks lie on the floor | `tests/unit/actors/reactions/castWrecks.test.ts`, on the four real files | Collex-p2vi | Passed 2026-12-30 |
| Calm bodies | `tests/unit/actors/castMotion.test.ts`: "reduced motion: still while it waits …" | Collex-p2vi | Passed 2026-12-30 |
| Struck on white | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Struck on dark | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Never like skin | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Hero struck with reduced flashing | `tests/browser/hitsOnWhite.browser.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Colour split on white | `tests/unit/actors/hitSplit.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Arcs are no warnings | `tests/unit/view/draftingVellum.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| Warnings stay readable | `tests/browser/markerContrast.browser.test.ts` (vellum floor and crimson ink) | Collex-p2vi | Passed 2026-12-30 |
| The sheet stays white | `tests/unit/view/draftingVellum.test.ts` | Collex-p2vi | Passed 2026-12-30 |
| A movement for each build | `tests/unit/actors/castMotion.test.ts`, `tests/unit/actors/ownWays.test.ts`: waiting, hit and death of walkers and fliers against each other and against the usual body of their kind | Collex-p2vi | Passed 2026-12-30 |

Cost: the pose layer of K-04 takes about 0.03 to 0.04 ms a frame on the processor (0.04 to 0.05 ms before, 0.07 to 0.09 ms with it, measured in Node). The crowd gets no new work. The weight of a boss adds about 0.005 to 0.01 ms a frame for the one boss of a Zone. No new file to load; `anim_hound.glb` grows by 161 bytes gzipped.
The new bodies cost no more than the usual ones (Node, per figure and step): trooper and usher 8 to 10 µs against 7 to 9 µs with the usual stance, which is within the noise; the four that fly 0.1 to 0.2 µs against 0.5 to 0.9 µs. A smaller boss costs as much as a main boss.

Generated motion (Collex-dx15): nine clips, the best of each move put on the standin raw and cleaned. No clear winner, so nothing ships. Film: `review/2026-12-30/animation/generated-motion-compare.mp4`.

Films (graphics card, play view, true speed, before = before this change): `review/2026-12-30/animation/hammer-chain-before-after.mp4`, `review/2026-12-30/animation/standin-duel-before-after.mp4`. `review/2026-12-30/animation/boss-fight-before-after.mp4`, `review/2026-12-30/animation/baton-and-guns-before-after.mp4`. Jumps: `motion-hero`, `motion-duel`, `motion-fight`, `motion-boss`, `motion-baton`, `motion-shotgun`, `motion-rifle`.

Round 4, same conditions, in `review/2026-12-30/animation/`: `trooper-before-after.mp4`, `usher-before-after.mp4`, `weaver-before-after.mp4`, `leviathan-before-after.mp4`, `colossus-before-after.mp4` (its "after" side already wears the new white body, which is still being made). Not filmed after the change: fork, prism, arbiter, Dreadnought, Wraith, Pale Sovereign, and none of the smaller bosses; those were judged on still strips. Jumps: `motion-boss-*`, `motion-body-*`.

Footsteps and splashes still need a listening judgement in play. The crowd timings and scene comparisons follow below.

## 1 January 2027

Confirmed the twelve playable films in `review/2026-12-30/animation/` and tested the motion jumps in `tests/unit/game/reviewMotion.test.ts`. The nine-second comparison shows stagger, idle and braking on the same actor. The generated takes did not clearly improve the existing performance. No replacement shipped.

[Mid-tier stress test with 190 additional enemies](crowd.md)
