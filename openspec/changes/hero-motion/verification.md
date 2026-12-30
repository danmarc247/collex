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

Cost: the pose layer of K-04 takes about 0.03 to 0.04 ms a frame on the processor (0.04 to 0.05 ms before, 0.07 to 0.09 ms with it, measured in Node). The crowd gets no new work. No new file to load; `anim_hound.glb` grows by 161 bytes gzipped.

Generated motion (Collex-dx15): nine clips, the best of each move put on the standin raw and cleaned. No clear winner, so nothing ships. Film: `review/2026-12-30/animation/generated-motion-compare.mp4`.

Films (graphics card, play view, true speed, before = before this change): `review/2026-12-30/animation/hammer-chain-before-after.mp4`, `review/2026-12-30/animation/standin-duel-before-after.mp4`. Jumps: `motion-hero`, `motion-duel`, `motion-fight`.

Open: bosses (task 1.9), arm poses for baton and guns and footstep sounds (task 1.10), frame time with 190 enemies on `mid` (performance worker), golden pictures that show K-04.
