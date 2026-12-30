# Verification

| Scenario | Verification | Evidence |
|---|---|---|
| Contact on the step of the damage | `tests/unit/actors/heroMotion/motion.test.ts`: "blow %i at %i %% attack speed …" (three blows at 0, 35 and 90 %); `phases.test.ts`: at most one step off for every weapon from -40 to 200 % | Passed |
| Attack and dash answer at once | `motion.test.ts`: "an attack and a dash show in the next frame while standing / running" | Passed |
| Planted feet | `motion.test.ts`: "a foot on the floor stays where it stands" (run, turn, stop, three blows) | Passed |
| Both hands on the grip | `motion.test.ts`: "both hands stay on the hammer"; `tests/browser/actors.browser.test.ts`: "two-handed weapons keep the left hand on the fore-grip" | Passed |
| Start, stop and turn | `motion.test.ts`: "leans into a start, sits back in a stop, and the hammer arrives last", "the chest turns after the figure" | Passed |
| Antennas trail | `trail.test.ts`, two tests | Passed |
| Calm figure | `motion.test.ts`: "stands still, and still strikes" | Passed |
| Step into the blow | `standin.test.ts`: "a standin steps into its blow on a planted rear foot" | Passed |
| Light hit in a crowd | `standin.test.ts`: "a light hit turns the chest at once and lets go within a second" | Passed |
| No two alike | `standin.test.ts`: "two seeds walk differently, one seed always the same" | Passed |
| Hammer clear of the body | `tests/unit/actors/heroMotion/readable.test.ts`: eight headings on the picture of the play camera | Passed |
| Knees before the upper body | `heroMotion/buckle.test.ts`: "hit from the front / back / left / right: knees, then a moment on them, then the rest" | Passed |
| Hips against shoulders | `heroMotion/buckle.test.ts`: "turns the shoulders against the hips and sags as a foot lands" | Passed |
| Spine in the gallop | `tests/unit/actors/houndClips.test.ts`: "bends its back in the gallop and keeps its head level" | Passed |
| Gather and land | `houndClips.test.ts`: "gathers low before the pounce and lands on its forelegs" | Passed |
| Contact of the stick on the step of the damage | `heroMotion/arms.test.ts`: "blow %i of the stick at %i %% attack speed …" (three blows at 0, 35 and 90 %) | Passed |
| On the target when the shot leaves | `arms.test.ts`: "the %s at %i %% attack speed points at the target when it fires, and is thrown up after it" | Passed |
| Left hand on the fore-grip | `arms.test.ts`: "both hands stay on the rifle / shotgun while K-04 runs, turns, stops and fires" | Passed |
| Every weapon has its own stance | `arms.test.ts`: "no two weapons are held alike" | Passed |
| A sound for every foot that lands | `arms.test.ts`: "tells every foot in turn …"; `tests/unit/game/drawnSteps.test.ts` | Passed; not judged by ear |
| A sharp turn to the left | `readable.test.ts`: "it goes round in front of the body in a turn to the left" (at most 2 pictures hidden, 6 before) | Passed |
| Feet of a boss hold | `tests/unit/actors/bossWeight.test.ts`, all six; `tests/browser/actorReview.browser.test.ts`: "boss_… keeps its feet and has its clips" | Passed |
| The blow comes out of the floor | `bossWeight.test.ts`: "the pelvis goes ahead before the arm …", all six; `bossMotion.test.ts` keeps the hit moments of the clips | Passed |
| Hips lead a turn | `bossWeight.test.ts`: "the pelvis turns before the chest, and the head looks ahead", all six | Passed |
| Never quite still | `bossWeight.test.ts`: "never stands still, unless motion is reduced", all six | Passed |
| Each boss by its own movement | `bossWeight.test.ts`: "no two main bosses move alike while they stand" | Passed |
| A splash under the drawn foot | `tests/unit/game/wetStep.test.ts`, two tests | Passed |
| Main bosses strike differently | `tests/unit/actors/smallerBosses.test.ts`: "the same slam looks different on each main boss …" | Passed |
| Smaller bosses stand on their feet | `smallerBosses.test.ts`: "a carrying foot stays in place …", all eleven | Passed |
| One habit each | `smallerBosses.test.ts`: "has a habit that its body does not have …", all eleven; "no two smaller bosses move alike" | Passed |
| A movement for each build | `tests/unit/actors/castMotion.test.ts`: "stands otherwise than the usual soldier", "no two of them hang, give way or fall alike" | Passed |
| Feet of the new bodies hold | `castMotion.test.ts`: "a foot on the floor goes back exactly as fast …" | Passed |
| New bodies strike on the step of the damage | `castMotion.test.ts`: "the arm goes from the coil …", "is drawn back before the hit …" | Passed |
| Wrecks lie on the floor | `tests/unit/actors/reactions/castWrecks.test.ts`, on the four real files | Passed |
| Calm bodies | `castMotion.test.ts`: "reduced motion: still while it waits …" | Passed |
| Struck on white / on dark, Never like skin | `tests/browser/hitsOnWhite.browser.test.ts` | Passed |

Cost: the pose layer of K-04 takes about 0.03 to 0.04 ms a frame on the processor (0.04 to 0.05 ms before, 0.07 to 0.09 ms with it, measured in Node). The crowd gets no new work. The weight of a boss adds about 0.005 to 0.01 ms a frame for the one boss of a Zone. No new file to load; `anim_hound.glb` grows by 161 bytes gzipped.
The new bodies cost no more than the usual ones (Node, per figure and step): trooper and usher 8 to 10 µs against 7 to 9 µs with the usual stance, which is within the noise; the four that fly 0.1 to 0.2 µs against 0.5 to 0.9 µs. A smaller boss costs as much as a main boss.

Generated motion (Collex-dx15): nine clips, the best of each move put on the standin raw and cleaned. No clear winner, so nothing ships. Film: `review/2026-12-30/animation/generated-motion-compare.mp4`.

Films (graphics card, play view, true speed, before = before this change): `review/2026-12-30/animation/hammer-chain-before-after.mp4`, `review/2026-12-30/animation/standin-duel-before-after.mp4`. `review/2026-12-30/animation/boss-fight-before-after.mp4`, `review/2026-12-30/animation/baton-and-guns-before-after.mp4`. Jumps: `motion-hero`, `motion-duel`, `motion-fight`, `motion-boss`, `motion-baton`, `motion-shotgun`, `motion-rifle`.

Round 4, same conditions, in `review/2026-12-30/animation/`: `trooper-before-after.mp4`, `usher-before-after.mp4`, `weaver-before-after.mp4`, `leviathan-before-after.mp4`, `colossus-before-after.mp4` (its "after" side already wears the new white body, which is still being made). Not filmed after the change: fork, prism, arbiter, Dreadnought, Wraith, Pale Sovereign, and none of the smaller bosses; those were judged on still strips. Jumps: `motion-boss-*`, `motion-body-*`.

Open: the footsteps and splashes in play, the footsteps by ear, frame time with 190 enemies on `mid` (performance worker), golden pictures that show K-04.
