## Decision: which numbers

Both sets, side by side. Hit-stop is shown in steps (1 step = 16.7 ms) and in milliseconds.

| Event | Live in `game.ts` today | Table in `feedback.ts` | Proposed in this change |
|---|---|---|---|
| hit on trash | stop 0, shake 0.08 | stop 0, shake 0.08 | same as table |
| hit, crit or elite target | stop 0.02 s (1.2 steps, 20 ms), shake 0.18, pulse 0.35 | stop 2 (33 ms), shake 0.22 | table, plus pulse 0.35 |
| hit, kill of trash | stop 0, shake 0.08 + death 0.14 = 0.22 | stop 0, shake 0.16 | table (one row, no double count) |
| hit taken by player | stop 0.025 s (1.5 steps, 25 ms), shake 0.28, flash 0.22, pulse 0.6 | stop 2 (33 ms), shake 0.45, flash 0.28 | stop 2, shake 0.35, flash 0.25, pulse 0.6 |
| death of an elite | shake 0.14 | stop 3, shake 0.5, white 0.12 | table |
| death of the boss (`understudy`) | shake 0.14 | stop 4, shake 0.85, white 0.3 | table |
| explosion | shake 0.45, flash 0.18 | stop 3, shake 0.7, flash 0.25 | stop 3, shake 0.6, flash 0.22 |
| static detonation | none | stop 2, shake 0.4, blue 0.18 | table |
| player death | shake 0.14 | stop 4, shake 0.9, flash 0.5 | table |
| dodge, shot, prop break, exit open | none | shake 0.04, 0.1, 0.12, 0.2 | table |

Why a proposal that is not the table everywhere: 0.45 shake on every hit taken is the loudest repeat event in a mob (the camera would sit at 0.45 squared times 0.38 m = 0.077 m offset most of the time), and 0.7 for every barrel adds up fast in a chain of barrels. The proposal lowers two rows by about a fifth. The owner can pick the table, the live numbers or the proposal by changing the table only; no other file holds a number.

## Decision: reduced motion

Three sources say three things. Proposal: shake 0, hit-stop 0, flash capped at 0.15 (a screen flash is a photosensitivity risk even when nothing moves), pulse unchanged. Alternative: the table's header, hit-stop stays. The owner decides.

## Decision: refractory time

A mob of 12 runners each landing a 2-step hit-stop would freeze the game for 24 steps. After a hit-stop ends, a new one of 2 steps or less is ignored for 6 steps (100 ms); rows of 3 or 4 steps are never ignored. The numbers are starting values.
