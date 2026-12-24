# Design: Environmental Traps

- **Simulation**: `src/sim/systems/traps/` holds the rules, `trapsAndDestructibles.ts` steps them. `floorHazardState.ts` decides which level has hazards, `worldFloorHazards.ts` runs them inside `step()`, `hazardStrikes.ts` lets weapons hit them.
- **View**: `src/game/view/level/groundHazards.ts` with `breakableHazardView.ts` (canisters, coolant pipes) and `floorHazardView.ts` (steam, tripwires).

## Decisions (24 December 2026)

- **No hazards in Sector I, the outposts and the final arena.** The first Zones stay readable for a new player, and the Pale Sovereign brings all the danger of its own fight. The first text promised all five Sectors.
- **A chained canister has its own fuse.** It blows after its warning, not in the next step, so a player can see the chain coming.
- **Breakable cover crates are withdrawn.** The owner decided against them. The capability `destructible-cover`, tasks 1.5 and 2.4 and the cover half of 3.2 are removed. No level places a crate. The unused rules for them in `src/sim/systems/traps/` are left to the clean-up of unused code.
- Task 3.3 (full verify and pictures) is removed. The one shared verify run of the lead and the owner acceptance of 23 December 2026 (looks count as accepted for now, each with a REVIEW jump) cover it; this change does not repeat them.
