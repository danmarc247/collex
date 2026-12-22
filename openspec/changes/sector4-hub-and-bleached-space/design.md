# Design: Sector IV — Blueprint & Bleached Space

## Architecture & Systems
- **Simulation (`src/sim/`)**:
  - Outpost Hub `hub_bleach` blueprint catalog management, operator state, and calibration tier progression.
  - Zone environment systems for `white_void`, `schematic_vellum`, and `frost_monolith`: one hazard per zone, see "Zone hazards" below.
  - Deterministic fixed-step updates (1/60 s) for cryo-lock hazards and hub calibration state, decoupled from rendering.
- **Engine / Renderer (`src/engine/` & `threejs-webgpu-tsl`)**:
  - TSL materials for high-key white photometric isolation, CAD wireframe projection lines, and frosted monolithic cryo-refractions.
  - Post-processing glare contrast and wireframe edge detection via TSL passes.
- **HUD (`src/game/` / UI)**:
  - Hub blueprint catalog UI, calibration status panels, and zone hazard meters (glare, cryo-lock freeze status).

## Skills Applied
- `game-systems`: ECS traits and deterministic fixed-step hazard/hub simulation.
- `threejs-webgpu-tsl`: TSL shaders for high-key lighting, wireframe grids, and frost refraction.
- `ui-input-accessibility`: Outpost Hub blueprint menus and zone HUD indicators.

## Zone hazards (22 Dec 2026)

Problem: the tasks ask for one large, unrelated system per zone, and hazards that are not drawn hurt players without warning (Collex-g8eb).

| Option | For | Against |
|---|---|---|
| A. As first written: breaking struts, rotating platforms, gravity shifts | most varied | six systems; moving floors can lock the player in or open a way out of the level |
| B. One shared pattern, one own effect per zone | one placement, one warning, one place to draw and tune | zones share a rhythm |
| C. No hazards at first | nothing to build | the late zones play like the early ones |

Chosen: **B**, by the coordinator. Rules for all six zones, in `src/sim/systems/lateZoneHazards.ts`:

- A hazard is a circle on the floor. Its cycle is idle, warning (at least 45 steps), active. The floor is never removed and no cell becomes unwalkable.
- Hazards stand in the rooms of the route from start to exit, never near the start, the exit or a station, and never two in one room.
- Damage is a share of the player's maximum health, so it stays right at any level. Dodge frames avoid it.
- **Off in play until they are drawn and the owner has seen them** (`LATE_ZONE_HAZARDS_IN_PLAY`). Tests switch them on per world.
- No hazards in the outposts.

| Zone | Hazard | Effect | Way out |
|---|---|---|---|
| `white_void` | glare flash | one hit and burn buildup at the end of the warning | leave the circle, or stand where a wall hides its centre |
| `schematic_vellum` | drafting grid | every second square of the grid hits, the others are cover; the pattern swaps each time | step onto a square that is not marked |
| `frost_monolith` | cryo field | fills the same chill meter as the wardens: slower, then nearly frozen for 60 steps; no damage | leave the circle |

### Drawing the hazards (22 Dec 2026, `Collex-dj57`)

| Option | For | Against |
|---|---|---|
| A. The striped marker of an attack | known already | looks like an enemy attack; many circles would drown the real ones |
| B. Glowing areas in the colour of the zone | cheap | the owner asked for "more metal/technical"; hard to see on white floors |
| C. Hardware set into the floor, with lamps that count | reads as part of the building; the lamps say when; works without colour | more geometry |

Chosen: **C**, in `src/game/view/fx/sectors/zoneHazards.ts`, the same for all six zones of Sectors IV and V:

- 16 metal housings on the edge and a plain, thin double line on both sides of the exact radius, no stripes and no filling. Always visible, also while idle.
- A lamp that is off is black and one that is on has the colour of the zone, so both are clear on white and on dark floors.
- **When:** in the warning the lamps light up one after another like a dial. When the last one burns, it goes off.
- **What:** the middle and the effect differ per zone. The hardware is below 13 cm, because the player walks over it.

| Zone | Hardware | Warning | Effect |
|---|---|---|---|
| `white_void` | lamp behind six blades | rays grow from the lamp and end at walls: no ray, no hit | the rays flare for 14 steps |
| `schematic_vellum` | floor plates of 1 m, only on the squares that hit next; bare floor is cover | the cross on every plate lights up | a beam out of every plate for 14 steps, then the plates of the next pattern come up out of the other squares |
| `frost_monolith` | grate with nozzles | the shaft lights up | the floor turns blue and ice stands on it as long as it chills |
| `splintered_web` | seven floor plates; four steady lamps say that it waits for a step | the cable ducts light up | the plates lie crooked as long as the ground is slow |
| `astrolabe_abyss` | stacked rings around a lens | arrow heads run outwards | a ring exactly where the simulation tests it |
| `synaptic_cortex` | three electrodes | discharges grow outwards | three discharges; the electrodes count them down |

`LATE_ZONE_HAZARDS_IN_PLAY` stays `false` until the owner has approved the pictures.

## The route through Sectors IV and V (22 Dec 2026, `Collex-dfz0`)

Both Sectors need the same thing: Zones that open in order, floors, a Zone boss, a resume floor, a sign-off, save and load. This section also holds for `sector5-hub-and-collapse-zones`.

### Where the rules live

| Option | For | Against |
|---|---|---|
| A. Copy the Sector III pattern twice | Known to work; Sectors stay independent | About 2,300 lines per Sector (progress, flow, adapter), and each of the six bugs found on 22 Dec sat in one of these copies |
| B. One shared Sector progress for II to V | One rule set for the whole campaign | Rewrites Sectors II and III, their contracts and saves, while four other branches edit the same files |
| **C. One shared module for IV and V only (chosen)** | About 400 lines for both Sectors; II and III are not touched; they can move over later | Two patterns exist side by side until then |

The adapters of Sectors IV and V already hold, parse and save `zones`, `floorCheckpoints` and `canAccessOutpost5`, and `save.ts` stores them through the registry. So C needs no new save format:

- `src/sim/systems/lateSectorProgress.ts`: pure rules (which Zone is open, floors, levels, in progress, cleared, resume floor).
- `src/sim/systems/lateSectorRun.ts`: the running Zone of a world and the floor being built. No imports from the flow files, so `flowState.ts` can read it.
- `src/sim/systems/lateSectorFlow.ts`: deploy, descend, step with the Zone boss, extract, leave, die.
- `flowHub.ts`, `flowState.ts`, `flow.ts` and the two adapters only call these.

### Which scene the floors use

| Option | For | Against |
|---|---|---|
| `tenement` | No Sector II hazards | Field encounters of Sector I, and the story picks a Sector I intercom |
| `stacks` | No Sector II hazards | Counts as Stacks depth: raises `bestDepth`, item level and rarity |
| **`foundry` (chosen)** | Sector III already works this way, the atlas expects it | Every check for Sector II ground must exclude the new Zones |

The checks change from "not a gallery Zone" to one function, `isFoundryGround`.

## Services of Outpost IV (22 Dec 2026)

Problem: recipes, shop, calibration and standing of Outposts II to V exist as pure functions (`src/sim/economy/outpostServices/`), but only those of Outpost II can be used in play.

| Option | For | Against |
|---|---|---|
| A. A second system with its own blueprint items and calibration tiers, as the task was first written | matches the wording | doubles the recipes and the standing that exist; one more thing to save |
| B. Commands for Outpost IV on the existing functions | small; saves and prices stay as they are | the blueprint catalog is the list of recipes, not something to collect |
| C. One general command for all outposts | least code later | Outpost II has its own commands with a HUD; changing them now touches files in use |

Chosen: **B**, in `src/sim/systems/outpostIVServices.ts`. "Calibration tier" in the task means the standing with the outpost.

- Commands: `outpost4_buy`, `outpost4_craft`, `outpost4_restock`. Each answers with an `outpost_service` event. The standard `calibrate` command grants standing here after a successful purchase.
- `outpost4Services(sim)` gives the HUD (task 1.6) everything it shows. Until that HUD exists the player cannot reach the services.
- The rarity limit by character level applies, as at the furnace of Outpost II.
