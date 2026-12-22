# Design: Sector III Enemies and Bosses (Gallery & Optic)

## Architecture & Systems
- **Simulation (`src/sim`)**: Pure deterministic logic for enemy state machines, pathfinding/movement, attack cool-downs, beam-split telegraph timers, and affix modifier calculations. Imports neither Three.js nor the DOM.
- **Engine / Renderer (`src/engine`)**: Instantiates enemy meshes, refraction materials via TSL, and beam-split telegraph visual indicators.
- **Game (`src/game`)**: Coordinates zone encounter spawning, boss phase transitions, and HUD sync.

## Skills Involved
- `game-systems`: ECS traits, deterministic step logic, deterministic RNG.
- `threejs-webgpu-tsl`: TSL materials for refractive enemies and beam-split laser telegraphs.
- `spec-workflow`: OpenSpec change lifecycle and validation.

## References
- Follows binding rules in `AGENTS.md`.

## Drawing the abilities (22 Dec 2026, `Collex-dj57`)

Problem: the abilities ran in the simulation, but nothing drew them. Part of the event markers (`telegraph` events) was even removed again after 0.15 s, because `Fx.cancelCheck` cancels the marker of an enemy that cannot strike at that moment.

| Option | For | Against |
|---|---|---|
| A. Repair the event markers and add an event per ability | uses what exists | every state needs a start and an end event; a lost event leaves a mark behind or an invisible wall |
| B. Draw from the simulation state in every frame | what is drawn is what blocks and hurts; ends with the state by itself; sizes come from the same numbers | the view has to know the state objects of three Sectors |
| C. New meshes per ability in the actor files | close to the figures | those files are at their size limit; many draw calls |

Chosen: **B**, for Sectors III, IV and V, in `src/game/view/fx/sectors/`.

- One module per Sector (`sector3.ts`, `sector4.ts`, `sector5.ts`), one for the floor hazards (`zoneHazards.ts`), one for the shared signs (`status.ts`). The wiring is `SectorFx` in `index.ts`.
- All metal parts of a Sector are two instanced meshes, all energy a third: at most three draw calls per Sector, two materials for all. They exist from the start, so the loading warm-up compiles them.
- Attack marks use the marker every attack in the game has. A lasting area shows only its rim, and only within 2 m of the player.
- Energy lies below the floor marks (render order 9 and 10), so an attack marker is never covered.

Signs, the same in all three Sectors; the shape says it, the colour only supports it:

Why two metal meshes: in a mesh that holds several parts, every instance runs through the vertices of all of them. With one mesh, 50 small plates cost as much as 50 coils, and the drafting grid alone drew about 600,000 triangles, more than the budget of a whole scene.

| Option | For | Against |
|---|---|---|
| A. One mesh for all parts | one draw call | the triangle cost above |
| B. One mesh per part | no wasted triangles | up to 9 draw calls per Sector |
| **C. Small parts (below 160 triangles) in one, large ones in another (chosen)** | two draw calls; the many parts are the small ones | the few large parts still carry each other |

Orange markers on the white floors of Sector IV were pale: they lost their stripes and arrow heads.

| Option | For | Against |
|---|---|---|
| **A. Dark stripes and a stronger cover on white floors (chosen)** | the same marker, no extra draw; one value set per zone | the stripes are dark in Sector IV and bright elsewhere |
| B. A dark area below each marker | the marker itself stays the same | twice as many floor marks |
| C. Darker floors | helps everything | changes the look of the zones, which is not part of this work |

The shockwave ring of a phase change stayed in full size for the whole 48 steps of immunity. The push is over after one step, so the ring looked like a danger area next to real warnings, and it was nearly white on the white floors of Sector IV.

| Option | For | Against |
|---|---|---|
| A. Another colour | smallest change | still stands around like a danger area |
| B. No ring | less on the floor | the push has no visible cause |
| **C. One wave that runs out and is gone after 24 steps (chosen)** | shows the push and nothing else; the shell shows the immunity | differs from Sectors I and II, which keep their ring |

| Sign | Meaning |
|---|---|
| closed faceted shell | nothing hurts this enemy now |
| three shards that close in | the shell comes in less than 40 steps |
| plates around the body | a shield; one quarter of the circle per quarter that is left |
| mirror plates in front | shots from there are turned away |
| thin ring that runs outwards on the floor | an unseen enemy stands here |
| arrow heads that point at the player's feet | the player takes more damage |
| arrow heads that run from the player to an enemy | that enemy takes energy from the player |
| tanks on the back | it blows up after its death |
| three muzzles over the shoulders | it fires three bolts at once |

### States of Sector III

| State | What it does to the player | Drawn before | Drawn now |
|---|---|---|---|
| `barriers` | closes floor cells: an invisible wall | no | one steel column per closed cell; sinks to 45 % in the last 45 steps |
| `beam` (telegraph, firing) | three beams, damage | marker for 0.15 s | three emitters rise from the floor, three lanes fill, then the beams |
| `flares` | blast after the death of an *Ultraviolet Flare* elite | no | tank where it fell, circle that fills |
| `cloaked` | an enemy that cannot be seen or aimed at | no | plates switch off one after another until a few plates and the visor are left (a drone turns faint); ring on the floor; fully visible again before it can hit |
| `vulnerabilitySteps` | takes more damage after an ambush | no | arrow heads at the player's feet |
| `immuneSteps` (boss stage) | hits do nothing | no | shell |
| Prism Shielded pulse | hits do nothing | no | shards, then shell |
| frontal deflection (sentinel, *Refractive Mirror*) | shots are turned away | no | mirror plates |
| `refractCooldown` (caster) | its bolt splits | no | crystal on its head, lit while ready |
| *Chromatic Split* | three bolts | no | three muzzles |
| *Monolith Bastion* | raises a wall when hurt | no | plates on the flanks, lit while ready |
| *Optic Mirage* | cloaks | no | crystal, and the cloak itself |
| ailment aura of an elite | burn, shock or poison near it | no | rim of the area |
| lasers of `polarized_prism` | damage | yes, `galleryOpticView.ts` | unchanged |

**A cloaked enemy stays fair:** the view shows it again early enough that every hit of a Stalker comes after at least 30 fully visible steps (`tests/unit/actors/cloak.test.ts`).

*Reduce flashing* and *Reduce motion*: nothing spins or pulses, the lanes of a shot do not flash, beams are dimmer.
