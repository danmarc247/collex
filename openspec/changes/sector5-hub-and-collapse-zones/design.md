# Design: Sector V: Signal Collapse

## Where it lives

- Hazards: `src/sim/systems/lateZoneHazards.ts`, drawn in `src/game/view/fx/sectors/zoneHazards.ts`.
- Route: the shared late Sector module, see below.
- The finale, its arena and its gate conditions belong to `finale-stage`.

## Zone hazards (22 Dec 2026)

The three collapse zones use the shared hazard pattern of Sector IV. Options, choice and common rules: `sector4-hub-and-bleached-space/design.md`, "Zone hazards". It replaces the breaking struts, rotating platforms and gravity shifts first planned here, because moving or missing floor can lock the player in. How they are drawn: the same file, "Drawing the hazards".

| Zone | Hazard | Effect | Way out |
|---|---|---|---|
| `splintered_web` | overloaded floor | stepping on it starts the warning; then it breaks: one hit, and slow ground for 180 steps | step off during the warning |
| `astrolabe_abyss` | ring beam | a ring grows from the centre to the edge and hits once where it passes | dodge through it, or leave the circle |
| `synaptic_cortex` | synaptic surge | three pulses, each with little damage and shock buildup | leave the circle |

## The route through Sector V (22 Dec 2026, `Collex-dfz0`)

Sectors IV and V share one module; the options and the reasons are in `sector4-hub-and-bleached-space/design.md`, "The route through Sectors IV and V".

The way into `wet_room_finale` is not a floor of that module: it calls `finaleGateMissing` and `enterFinale` from the `act4-finale` change. The simulation cannot read the story, so the command carries what the story knows, and the simulation checks level and Zones itself.

## Withdrawn (24 Dec 2026)

| First plan | Why not | Kept instead |
|---|---|---|
| Outpost V loses integrity down to 0, floors break, warnings in the HUD | After an ending every outpost stays reachable and Outpost V sells its services (`sector5-route`, "Free roam over the whole route"). A destroyed outpost would take both away. | The look of the outpost |
| Water rises in `wet_room_finale` and deals electric damage | The rising water is a picture of an ending (`src/game/view/level/wetRoomFinale.ts`). Damage there would punish one choice of the story. | The picture without damage |
| A separate acceptance screenshot | Part of the final verify | Task 1.10 |

Chosen without the owner, who was away; both can come back as own changes.
