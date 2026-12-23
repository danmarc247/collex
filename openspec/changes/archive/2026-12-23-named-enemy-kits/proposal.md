# Named enemy kits

## Why

Every named enemy of Sectors II to V has its own model in `public/assets/enemies/parts/`, but the game still draws all of them with the same five figures. The owner approved the look of all 15 kits on 2026-12-22.

## What Changes

- Each named enemy of Sectors II to V is drawn with its own kit: in Sector II by the archetype the simulation gives it, in Sectors III to V by its enemy kind.
- The kits of a zone load with that zone and leave with it. Outposts, Sector I and the finale load none.
- A kit that does not load is reported, and its enemies keep the present figure.
- Kit parts move with the simulation time. They stop while the enemy is frozen, and fall with it when it dies.

## Impact

- `src/game/view/actors/`, `src/game/registry.ts`. No change to the simulation, its hitboxes or its balance.
- Approved pictures: the kit sheets the owner saw on 2026-12-22. A visible difference in the game goes back to the owner.
