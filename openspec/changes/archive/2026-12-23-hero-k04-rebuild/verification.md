# Verification for hero-k04-rebuild

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Budget and proportions | `tests/browser/actors.browser.test.ts` | Collex-r5w | Vitest passed 2026-12-22 at 80c6db36 — the hero K-04 is one lean skinned mesh in budget, on its own skeleton, KayKit figure hidden |
| Grounded states | `tests/browser/actors.browser.test.ts` | Collex-r5w | Vitest passed 2026-12-22 at 80c6db36 — K-04 keeps the soles on the floor in every state and never sinks |
| Two-handed grip | `tests/browser/actors.browser.test.ts` | Collex-r5w | Vitest passed 2026-12-22 at 80c6db36 — two-handed weapons keep the left hand on the fore-grip; one-handed ones let it go |
| Labels | `tests/browser/actors.browser.test.ts` | Collex-r5w | Vitest passed 2026-12-22 at 80c6db36 — no medieval names: weapon class labels and item base names follow the industrial set |

## Forward motion and dialogue, 23 December

The Chromium actor harness tracks both toes in world space within 3 cm of
rest height for four seconds after a one-second warmup. At 2 m/s the
previous walk moved a planted toe 44 cm. Reducing the forward walk stride
from 2.2 to 0.85 and its native clip speed from 1.62 to 1.45 m/s reduced
that to 9.1 cm. At 1.25, 1.5 and 2.5 m/s the peaks were 8.7, 8.1 and
8.8 cm. The 7.8 m/s run stayed at 1.6 cm. All 29 actor tests passed.
Reverse motion retains its original stride. These samples cover forward
motion only. Coat stiffness and owner review remain open.

Story revision `51a24678` replaced the old weapon term with “pole-cannon”
in dialogue and stage directions. A case-insensitive search of `story/`
found no remaining “halberd” references.

[Three side views](../../../../docs/engineering/media/decisions/walk.png)
sample the rifle walk at 1.0, 1.2 and 1.4 seconds. Run
`VITE_REVIEW_SHOTS=../../docs/engineering/media/decisions npm run test:browser -- actors.browser`
to regenerate the strip. All 30 cases passed with capture enabled.

## Joint weights during a dodge

The shared skinning helper jumped from 25% to 75% influence across a joint.
It now splits the weight evenly at the seam and clamps the projection to
the nearest segment. Two numerical tests cover straight and bent joints.
The capture command above passed all 31 actor cases and also sampled dodge
steps 3, 8 and 13 [before](../../../../docs/engineering/media/decisions/dodge-before.png)
and [after](../../../../docs/engineering/media/decisions/dodge.png). The broad
silhouette still looks stiff. Panel movement and owner review remain open.

Both dodge strips now use the same unobstructed 7.8 m deceleration curve
as the simulation. The earlier capture used a constant 12 m/s. A unit test
checks total distance and deceleration with and without a distance bonus.

Owner review 20 on 23 December 2026 — Playtest pending. Check the shorter walking stride.

Owner review 23 on 23 December 2026 — Approved. Keep the smoother joint bend during a dodge.

## Dodge alignment · Collex-enmh

On 23 December the actor fixture exposed a second horizontal translation in both root and hip tracks. K-04's hips ended up as much as 1.79 m from the simulated position on a backward dodge. The hero now uses private in-place copies of the four dodge clips. Vertical travel, rotations, timing and simulation stay intact. The four-direction Chromium test checks the 0.4 m radius throughout the dodge and eight recovery steps. Fifteen unit and 31 Chromium tests passed. Three opt-in shots were skipped in that run. Compare the separate fixed-camera capture [before](../../../../docs/engineering/media/decisions/dodge.png) and [after](../../../../docs/engineering/media/decisions/dodge-centered.png).

## Coat motion · Collex-72m

Each panel now uses five rope joints with greater freedom near the hem. The mesh and solver use the same bind points. In Chromium, the first and final visible sections differ in direction by more than 0.1 radians during a run. Turn, teleport, floor, stop and geometry checks pass. The side view shows the [three-joint panel](../../../../docs/engineering/media/decisions/dodge-centered.png) and [five-joint panel](../../../../docs/engineering/media/decisions/dodge-coat.png) with the same corrected dodge path. Try Debug → REVIEW → Collex-72m and press Space while moving. Owner sign-off remains open.
