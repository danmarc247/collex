## Why

Item 8 of the review list in bead `Collex-hw7`: "smeared paint instead of confetti decals" (small to medium). The reference is ref-08, the abstract-expressionist smeared and scraped pigment that `style-refs/NOTES.md` names as "direct blueprint for Collex's permanent floor combat splatter and weapon trail brushes": long dragged strokes, dry-brush bristle lines, a few heavy pools, and nothing like sprinkles.

`drawSplat` in `src/game/view/level/paint/brushes.ts` does the opposite for a kill: 3 to 5 jagged lobes, each with a chalk-white or black fleck slab turned at a random angle, 5 drips (`PAINT.drips`) and 14 speckles (`PAINT.speckles`), around a streak of 0 (the kill event carries `streak: 0`, so the smear branch never runs). On the floor that reads as confetti: many small separate marks of three colours. Only the halberd arc (`streak` = arc length) smears today.

The second half is the open idea in bead `Collex-xrj`, item 6: paint never decays except on level load, and no spec asked for decay; "owner to decide". `GAME.md` says paint stays "on the floor for good" (pillar 1, "kinetic soup"), so the default stays no decay. This change adds a selectable rule for the owner who wants it, off by default, with every number written down.

Not covered elsewhere: `as-built-baseline` describes paint as built (`paint-grid`, requirement "No decay"; this change leaves it true while the setting is off). `tileset-dark-floors` and `grittify-brutalist-look` change the floor under the paint, not the paint. The kill splat in the simulation (grid cells, radius, colours) is not changed.

## What Changes

- `smeared-paint`: a new kill brush: one main pool, a tapered drag smear in the direction of the blow, 5 to 8 dry-brush bristle lines, one same-hue scrape, 2 drips and 3 speckles, with hue jitter. The kill event carries a streak (1.3 times the radius) and the blow direction as its angle (the existing single random draw becomes a jitter of plus or minus 0.4 rad around that direction, so no random draw is added or removed). A measurable "not confetti" rule: at most 6 separate islands, the largest at least 75 per cent of the painted pixels. At most 48 canvas operations per kill splat.
- `paint-decay`: a setting `paintDecay` with three values: `off` (default, paint is permanent), `slow` (a cell clears 300 s after it was last written) and `fast` (60 s). Sim-side, deterministic, one event per cleared cell, erased softly in the view. A cell holding void never decays.

## Capabilities

### New Capabilities
- `smeared-paint`: the kill brush, the event fields, the island rule, the cost.
- `paint-decay`: the setting, the sim rule, the events, the view, the cost, determinism.

### Modified Capabilities
None. (`paint-grid` requirement "No decay" in `as-built-baseline` stays true with the default `off`; with `slow` or `fast` the requirements of `paint-decay` take precedence, which the spec states.)

## Out of scope

- The colours, glow gains and movement effects of paint (`PAINT` tuning, `PAINT_RULES`), the grid and its cells, the canister pool and corpse foam rules.
- Footstep smears (dragging paint along a walked path): a later idea, it needs a paint colour on the step event.
- Weapon trail brushes other than the existing halberd streak, which only gains the bristle lines.

## Impact

- Changed: `src/game/view/level/paint/brushes.ts`, `src/game/view/level/tuning.ts` (`PAINT`: drips 5 to 2, speckles 14 to 3, new brush numbers), `src/sim/systems/combat.ts` (`killEnemy`: angle and streak of the splat event), `src/sim/systems/paint.ts`, `src/sim/traits.ts` (`PaintGrid.born`, only when decay is on), `src/sim/sim.ts` and `src/sim/create.ts` (option), `src/sim/events.ts` (event `paintExpire`), `src/game/storage.ts` and `src/game/hud/state.ts` (setting), the settings menu and `src/game/hud/strings.ts`, `src/game/view/level/paint/paintLayer.ts` (erase).
- Golden: simulation hashes do not change with decay off (no new random draw, the grid is the same); the events of a kill change (angle and streak values), so any golden of events is updated. Floor screenshot goldens that show paint change.
- Look change (the shape of paint): needs the owner's sign-off (rule 13). Open question for the owner: ship the decay setting at all, and if so whether `slow` and `fast` (300 s, 60 s) are the right two numbers.
- Source beads: `Collex-hw7` (item 8) and `Collex-xrj` (item 6).
