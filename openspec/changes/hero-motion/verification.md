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

Cost: the pose layer of K-04 takes about 0.03 to 0.04 ms a frame on the processor (0.04 to 0.05 ms before, 0.07 to 0.09 ms with it, measured in Node). The crowd gets no new work. No file to load.

Generated motion (Collex-dx15): nine clips, the best of each move put on the standin raw and cleaned. No clear winner, so nothing ships. Film: `review/2026-12-30/animation/generated-motion-compare.mp4`.

Open: frame time with 190 enemies on `mid` (performance worker), golden pictures that show K-04.
