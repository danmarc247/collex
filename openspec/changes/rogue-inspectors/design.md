## Approach

Choose a legal elite replacement and three rival techniques per replay seed. Connect a short local warning and optional objective to the existing pack.

## Verification

Test spawn safety, single payout, death, save recovery and full-clear rules. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- A rival replaces one elite that the floor already has, in a room on the clear path. It keeps that elite's place in the spawn list, so XP, loot and paid-kill records stay the same.
- The three techniques reuse existing elite abilities and their warnings.
- The optional objective is a manner of defeat, for example without being hit. It pays with a line and a tally, not with items.
- Rivals appear on scaled replays only, at most one per run.

## Settled while building

- Half of the replays hold a rival. The run's seed decides it with a stream of its own, together with floor, technique, name and place.
- The rival is chosen after the floor stands with all its enemies. Nothing is spawned or removed, so every contract combines with it.
- Volley: three bolts at where the player is heading. Barrage: a ring of bolts along marked lanes. Leap: onto a marked spot.
- Sector V has no barrage rival, because its own elites use the barrage. Only heavy elites leap, because casters keep farther away than the leap reaches.
- The first technique comes 90 steps after the warning at the earliest, and the rival's own blow waits while a technique runs.
- The challenge needs no key and no answer: no hit from the volley rival, 45 seconds for the barrage rival, no stim against the leaping one.
- A beaten rival is known by the paid-kill record of the run, so the save needs only the tally.
