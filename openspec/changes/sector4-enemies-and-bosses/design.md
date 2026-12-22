# Design: Sector IV Enemies and Bosses

## Architecture & Systems
- **Simulation (`src/sim`)**:
  - `src/sim/systems/enemySystem.ts`: Handles AI behaviors, targeting, patrolling, and attack loops for drafting drones, cryo-wardens, vellum phantoms, and monochrome auditors.
  - `src/sim/systems/affixSystem.ts`: Manages elite affix packs (refracted, volatile, reinforced, silencing) and modifier calculations.
  - `src/sim/systems/bossSystem.ts`: Controls multi-phase boss state machines, health threshold triggers, and arena hazard generation.
- **Engine & Renderer (`src/engine` / `src/game`)**:
  - Syncs ECS enemy states, visual telegraphs, shield effects, and boss health bars to Three.js TSL materials and HUD stores.

## Applicable Skills
- `game-systems`
- `threejs-webgpu-tsl`
- `verification-before-completion`

## Drawing the abilities (22 Dec 2026, `Collex-dj57`)

Options, choice and the shared signs: `sector3-enemies-and-bosses/design.md`, "Drawing the abilities". The floors of Sector IV are white, so energy is dark and covers the floor instead of glowing on it.

| State | What it does to the player | Drawn before | Drawn now |
|---|---|---|---|
| `pulseIn` (warden) | freezing pulse, 5.5 m | marker for 0.15 s | circle that fills around the warden, then a ring that runs out |
| `chill`, `frozenSteps` | slower, then nearly frozen | no | ice around the player's feet, higher when frozen |
| `hazards` (boss) | waves of floor charges | no | hatch and circle per charge |
| `sweep` (boss) | four turning beams | no | four emitters, four lanes, the floor they will pass, arrow heads in the direction they turn, then the beams |
| `draining` (auditor, *Silencing*) | takes energy | no | arrow heads from the player to the enemy, rim of the area |
| `shield` (warden) | blocks from the front | no | four plates in front; their lamps show what is left |
| `shield` (auditor), `affixShield` | absorbs damage | no | plates in quarters |
| `immuneSteps`, *Bleached Stasis* | hits do nothing | no | shell, with shards before it |
| `cloaked` (phantom) | an enemy that cannot be seen | no | as in Sector III |
| `vulnerabilitySteps` | takes more damage | no | arrow heads at the player's feet |
| volley of a drafting drone | three bolts | no: its event marker is removed after 0.15 s, because the drone counts as walking while it aims | the cone the bolts fly through fills for the whole warning; three muzzles light up |
| `blasts` (*Volatile*) | blast after death | no | tank and circle |
| *Refracted* | three bolts, turns shots away | no | mirror plates and three muzzles |
| *Reinforced* | takes 20 % less damage, has a shield | no | flank plates, shield in quarters |
| *Overexposed* | burn near it | no | hot crystal, rim of the area |
