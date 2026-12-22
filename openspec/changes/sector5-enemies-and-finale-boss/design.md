# Design: Sector V Enemies and Finale Boss

## Architecture & Systems
- **Simulation (`src/sim/combat/`, `src/sim/ai/`)**: Add synaptic weavers, astrolabe arbiters, void fracture hounds, and the multi-phase Wet Room Capstone Boss. All enemy behaviors, attack telegraphs, phase transitions, and reward generation are deterministic fixed-step systems (`step()`).
- **Rendering & TSL (`src/engine/shaders/`, `src/engine/renderer/`)**: TSL glowing node materials for void fractures, astrolabe shields, and multi-phase boss visual transformations (WebGPU & WebGL 2 fallback).
- **Game / HUD (`src/game/scenes/`, `src/game/hud/`)**: Wet Room boss arena orchestration, multi-bar boss HP HUD, and Tier 5/6 Paradox reward payout screen leading into the ending transition.

## Skills Applied
- `game-systems`, `threejs-webgpu-tsl`, `test-strategy`, `verify-game`

## Drawing the abilities (22 Dec 2026, `Collex-dj57`)

Options, choice and the shared signs: `sector3-enemies-and-bosses/design.md`, "Drawing the abilities".

| State | What it does to the player | Drawn before | Drawn now |
|---|---|---|---|
| `tether` (weaver) | damage and a stack of anomaly along a line | marker for 0.15 s | lane of the exact width, then the tether for 0.16 s |
| `pounce` (hound) | damage where it lands | marker for 0.15 s | circle of the landing, arrow heads from the hound to it |
| `fields` | slower inside | no | edge, rings that close in, an anchor in the middle that dims with the time left |
| `barrageIn` (arbiter) | eight bolts | no | eight lanes, aimed as the bolts will fly |
| `shield`, `barrageArmed` | absorbs damage; breaking it causes the barrage | no | plates in quarters; hot lamps while a barrage is armed |
| `anomalyStacks` | takes 5 % more damage per stack | no | one shard per stack around the player; they sink while the stacks run out |
| `blasts` (*Collapse Catalyst*, *Synaptic Overload*) | blast after death | no | tank and circle |
| *Paradox Tethered* | gives ailments back to the player | no | coil over its head |
| *Temporal Fracture* | its slow fields slow more | no | anchor on its back |
| *Void Echo* | poison near it, acts more often | no | two shards, rim of the area |
| *Astrolabe Bastion* | large shield, barrage when it breaks | no | shield plates with hot lamps |
| ailment aura of an elite | burn, shock or poison near it | no | rim of the area |

The finale boss has its own module and is not part of this table.
