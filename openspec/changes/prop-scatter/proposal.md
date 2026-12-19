## Why

Bead `Collex-8y7` asks for prop placement with `@homie-rocks/scatter`. The bead's vetting note (and `npm view`, 19 Dec 2026) says: Apache-2.0, no dependencies, 0.1.0, takes the caller's RNG and documents its draw order, works in metres on the XZ plane. No Beads memory under "scatter" records a different verdict, so the package is proposed here, behind one adapter file, with the owner's one question (below) about its age.

Today `decorate()` in `src/sim/level/generate.ts` places props by room style only: a fraction of wall-side cells (`density` 0.22 to 0.34), islands in rooms of 80 or more cells (`area / 45`), loose bits (`area / 30`, half of them kept) and 4 to 8 red barrels. It knows nothing of the tileset (a cathedral-white `white_void` room gets the same 0.3 clutter as a rusted `corroded_noir` room), it places on a per-cell coin flip (so walls look speckled, not built), its only keep-out is a 3 by 3 square at room centres, and it has no budget: a sector holds about 740 props. The style references ask for the opposite: ref-05 and ref-12 dense, grimy and cluttered; ref-09, ref-20 and ref-28 stark and nearly empty, with a few objects placed on purpose.

Related and not duplicated: `enemy-placement` decides where enemies stand (it runs after props and avoids occupied cells; nothing here changes it), `hub-maps` makes hubs hand-authored (scatter does not run in hubs), `bigger-sectors` grows the sector area (the budget below scales with floor cells), and `grittify-brutalist-look` / `tileset-dark-floors` choose which mesh a prop kind shows per tileset (this change decides how many props there are and where, not how they look).

## What Changes

- A new placement step `src/sim/level/scatter.ts` replaces the placement loops of `decorate()`. It uses `@homie-rocks/scatter@0.1.0` (`KeepOut`, `Corridor`, `DiscIndex`, quota helpers) through one adapter file, `src/sim/level/scatterAdapter.ts`.
- Density by tileset (16 sector tilesets) and by room kind (8 kinds), as two tables of numbers.
- Keep-outs in metres: the route to the exit, other links, stations, start, exit, and a minimum spacing between props.
- Wall clutter in banks and gaps instead of a coin flip per cell.
- A prop budget per sector, with a fixed trim order.
- Non-solid litter gets a free yaw (16 steps) so it is not grid-aligned. Rendering stays one instanced mesh per kind with no new draw call.
- Same `decoration` RNG stream as today, so layout, lights and spawns do not change.

## Capabilities

### New Capabilities
- `prop-scatter`: the adapter, determinism, density tables, keep-outs, banks, budget, free yaw of litter.

### Modified Capabilities
None. (`level-props` in `as-built-baseline` keeps the prop kinds, solidity and hit points; this change only changes where props are put and how many.)

## Out of scope

- New prop kinds or meshes, prop textures, hub props, enemy placement, lights.
- Breaking or physics of props.

## Impact

- New: `src/sim/level/scatter.ts`, `src/sim/level/scatterAdapter.ts`, `src/sim/level/scatterTuning.ts` (the tables, named numbers with comments), tests.
- Changed: `src/sim/level/generate.ts` (`decorate()` calls the new step), `src/sim/level/schema.ts` (optional `yaw` on a prop), `src/game/view/level/props/propsView.ts` (use `yaw` when present), `package.json` (one new exact version).
- Golden level hashes change for every sector entry (props are part of the hash); hub and reference hashes stay.
- Package added: `@homie-rocks/scatter@0.1.0` (Apache-2.0, free and open source, no dependencies, imports nothing, so it satisfies rule 5 and runs in Node). Named here and in the pull request (AGENTS.md rule 6).
- Look change (the amount of clutter on screen): needs the owner's sign-off (rule 13).
- Open question for the owner: the package has one release (0.1.0, about two months old) and one maintainer. If that is too thin for "maintained" (rule 6), `design.md` names the fallback (about 150 lines of our own behind the same adapter).
- Source bead: `Collex-8y7`.
