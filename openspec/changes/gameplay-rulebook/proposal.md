## Why

The first playable alpha change states what the game does in one or two scenarios per behaviour. The owner asked for all gameplay logic to be spec-driven, with rich worked examples, so that any agent or reviewer can check a number against the rules without reading code, and so that tests and balance passes have a written source. Serves all three pillars of `GAME.md`: the kinetic soup needs exact timings, the staging shows through the two run meters, and the wet neon decay is carried by paint and interface rules that must stay deterministic.

## What Changes

- Ten new capabilities that refine the alpha at documentation level: the frame and step order, movement and dodge, the five weapon classes and eight gems, the damage formula with worked tables, six enemy kinds with pack and elite rules, loot tiers and drop maths, every station and command with prices, the Compliance and Friction meters, sector and endless-depth progression with saves and respawn, and the camera and input bindings.
- Every number in these specs is read from the tuning files in `src/sim/`, `src/game/camera.ts` and `src/engine/input.ts`. Where a rule has no number in code yet, the spec states it qualitatively and `design.md` lists it under "Open numbers".
- `design.md` explains how the rules fit into the minute-to-minute loop, the session loop, the endless Stacks loop, death and respawn, and the two feedback loops, with diagrams.
- No code, no new packages, no asset changes. Tests that exist for the alpha scenarios stay valid; the new scenarios add coverage listed in `tasks.md`.

Out of scope: balance beyond "not broken", Sectors II to IV, contract modifiers, the Strip Paint station action, the Afterimage cue core effect, music (the owner's loops: `owner-music-loops`).

## Capabilities

### New Capabilities
- `game-loop`: render loop, fixed step, step order, pause, hit-stop, level change.
- `player-movement`: speed, acceleration, click-to-move, dodge, paint effects on the player.
- `weapons`: attack phases, combo chain, one rule per weapon class, gems and cue cores.
- `damage-model`: item stat scaling, calibration, the damage pipeline, armour, stagger, knockback, worked examples.
- `enemies`: stats and level scaling, one rule per enemy kind, wake and pack rules, elites, corpses.
- `loot-tiers`: tier weights, drop tables, item shape per tier, Rig Frames, paradox affixes, pickup.
- `economy-stations`: every station, every command, prices, refusals, restock.
- `rating`: Compliance, Friction, thresholds, interface decay labels.
- `progression`: sector order, level seeds, endless depth scaling, run counters, saves, respawn.
- `camera-controls`: camera tuning, rotation, zoom, aim lead, shake, input bindings.

### Modified Capabilities

None. These specs add detail beside the alpha capabilities; where a number differs, `design.md` names the difference.

## Impact

- Documentation only: `openspec/changes/gameplay-rulebook/`.
- Tests: each scenario becomes at least one test named after it (skill `test-strategy`), tracked in `tasks.md`.
- Disagreements between the alpha specs and the code tuning are listed in `design.md` so the owner can decide which side moves.
