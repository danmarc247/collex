## Approach

Design one telegraphed timing room per chassis with alternate cues. Implement room checkpoints and instant retry using the Proving Bay reset.

## Verification

Verify all kits, reduced motion, controller input and unchanged progression. Keep all state local to the character.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- The trials run on the existing Proving Bay floor. No new map is added.
- One trial per chassis has three rooms. A room is a pattern of timed hazards and targets on the same floor.
- Training health, energy and stims are borrowed. Leaving, failing or finishing restores the real ones.
- Hazards show their first cycle before they can hit. Each cue has a shape and a sound.
- A finished trial is remembered and shown. It gives nothing else.

## The nine rooms

All positions are metres from the centre of the bay (`+x` east, `+z` south), where the target stands. They lie on the cells that are walkable today. A step is 1/60 s. The numbers live in `src/sim/world/provingTrials.data.ts`; this table explains them.

A room is a cycle of marked strikes that repeats, and a goal made of beats (dodge, hold, skill, weapon hit). A strike hurts once, at the end of its warning, and only inside its mark. It takes half of the training health, whatever armour is worn, so the second hit fails the attempt.

| Trial | Room | Pattern | Warning | Goal |
|---|---|---|---|---|
| Vanguard Breacher | 1 On the beat | One circle, 1.8 m, on the pad | 72 steps | Dodge through 2 strikes |
| Vanguard Breacher | 2 Both sides | Two circles, 1.6 m, left then right | 60 steps each | Dodge through 4 strikes |
| Vanguard Breacher | 3 Answer it | One circle, 2.4 m, round the target | 54 steps | 3 times: dodge through, then hit the target within 130 steps |
| Arc Technician | 1 Cast, then strike | One circle, 2.2 m, round the target | 78 steps | 2 times: cast a skill, then hit within 150 steps |
| Arc Technician | 2 Three count | Two cones from the target, one after the other | 66 steps each | 2 times: cast, hit, hit, at most 120 steps between them |
| Arc Technician | 3 Full circuit | One circle, 2.4 m, round the target | 60 steps | 2 times: cast, hit within 150 steps, dodge through the strike |
| Optic Marksman | 1 Pick your spot | Two circles, 1.5 m, each over one ring | 78 steps each | Stand still 120 steps in each of 2 rings |
| Optic Marksman | 2 Three corners | Three cones round one point, in turn | 66 steps each | Stand still 75 steps in each of 3 rings, then again in the first |
| Optic Marksman | 3 Hold, then fire | Three circles, 1.1 m, one per ring | 54 steps each | 3 times: hold 45 steps, then hit the target from the ring within 120 steps |

Rules for all rooms:

- **Dodge through** means: untouchable when the strike lands, and inside the mark at that moment or at most 12 steps before. Walking out of a mark is safe but does not count.
- **Hold** counts up only while the hero stands still in the lit ring. Stepping out keeps the time already held.
- **Too late** for a follow-up hit starts that round again. It is not a failure and costs nothing.
- **First cycle.** A room first shows one whole cycle without harm and without counting. Its marks are pale outlines without stripes. A retry skips this, because it was seen.
- **Failing** refills training health and energy and starts the count of the same room again, in the same step. The hero stays where they are. The cycle runs on, so no mark appears or vanishes by surprise.
- **Checkpoint.** A finished room stays finished until the trial ends. After 60 steps the next one begins.
- **Every weapon** reaches: the hold rings of the third Marksman room lie at most 1.6 m from the target, inside the reach of the baton (1.9 m plus the target).
- **Energy** fills up again after each finished round, so a costly weapon does not stall a room.
- **Any skill** counts, also one that hits nothing. A skill beat has no time limit, because the longest cooldown is 480 steps.

## Cues

| What it says | Shape on the floor | Sound | Without sound | Without motion |
|---|---|---|---|---|
| Strike coming | Striped mark that fills | `trial:warn` | The mark, and `INCOMING 3`, `2`, `1` on the card | The mark fills in three fixed jumps, its stripes stand still |
| Strike lands | Short flash of the mark | `trial:strike` | `INCOMING` ends, training health drops | No flash; the full mark goes out |
| Showing only | Pale outline, no stripes | same warning, no strike sound | `WATCH. THIS ONE IS FREE` on the card | same outline |
| Hold here | Blue double ring that fills | `trial:beat` when done | `STAND STILL IN THE RING` with the share held | The fill follows the held time only |
| Cast now | Crossed bars at the target | `trial:beat` | `USE A SKILL` on the card | still |
| Hit now | One bar at the target | `trial:beat` | `HIT THE TARGET` on the card | still |
| Checkpoint | One filled square per finished room | `trial:cleared` | `ROOM 2 OF 3` | still |
| Retry | The count goes back to zero | `trial:retry` | `RETRY 2 // SAME ROOM` | still |

The card at the top right takes the place of the bay readout while a trial runs. No cue depends on colour alone.

## Starting and leaving

The calibration console of Outpost-04 offers the trial of the current chassis. Starting it lights a ring in the bay; the trial begins when the hero steps into it. Nothing is borrowed before that. The same button leaves. Walking out of the bay shows `RETURN TO THE BAY` for 180 steps, because a dodge is 7.8 m long and the bay 8 m wide. After that, or more than 6 m away, the trial ends. It also ends on travel, on another chassis, on another target setup and on a death with another cause.

## What is borrowed

- **Health, energy and a running stim** are noted when the trial begins and put back when it ends, for every reason above. One function does it, and `enterLevel` calls it before the old bay goes.
- **Stims are never taken.** An injection during a trial is free, also with an empty belt, so the count needs no repair. This holds outside the bay during the 180 steps too.
- **Saving** in the middle needs nothing: health and energy are not in a save, the stim count is unchanged, and an unfinished trial is not written. A loaded game has no trial running.
- **The result** is a list of finished chassis in the optional save field `provingTrials`. Unknown entries are dropped, and a damaged field reads as empty.
- **Nothing breaks.** Props ignore dodges and blows during a trial: a crate would pay out scrip, and a broken prop would change the floor.
- Strikes set training health directly. They do not go through armour, passives, relics or the damage history, so no cheat-death charge is spent.
