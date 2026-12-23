# Design: Prologue Onboarding Tutorial Zone

Rules: [AGENTS.md](../../../../AGENTS.md). Skills: `game-systems`, `content-standards`, `ui-input-accessibility`, `test-strategy`, `review-loop`.

## Layout

One cell is 1.075 m wide and 0.931 m deep. This geometry was built with the real `LevelBuilder` on 21 Dec 2026: `validateLevel` reported no errors.

| Part | First cell (col, row) | Size | Room kind |
|---|---|---|---|
| Spawn bay | 2, 4 | 8 x 8 | `start` |
| East corridor | 10, 5 | 22 x 6 | `corridor` |
| South corridor | 26, 11 | 6 x 9 | `corridor` |
| Encounter bay | 24, 20 | 13 x 11 | `elite` (guards the exit) |
| Neck and exit bay | 37, 22 | 14 x 8 | `exit` |

Neck floor: 37, 23, size 6 x 6. Exit bay floor: 43, 22, size 8 x 8.

| Place | Cell | Walk from the previous place |
|---|---|---|
| Start | 4, 7 | - |
| Dash seam | 17, 7 | 14.0 m |
| Encounter bay entry | 29, 20 | about 25 m |
| Drop point | 35, 25 | inside the bay |
| Exit | 47, 25 | 12.9 m |

Start to exit is 55.9 m, against 38.7 m today. Hostiles stand at (29, 24), (33, 23) and (33, 28). They wake at 9 m with a clear line of sight, so the corner keeps them asleep.

Only walking time grows (5.0 s to 7.2 s). The old 90 s target is dropped: 90 s of walking would need about 700 m.

## Decisions

1. **The drop belongs to the simulation.** Today `game.ts` counts `hit` events and spawns the vest, and the autoplay bot has its own copy. Both go. A prologue system in `step()` checks whether living prologue hostiles remain. It counts what is alive, not events, so no kill can be missed.
2. **Kills count in any step.** The last kill moves the state to pickup and marks earlier steps done. A player who fights first has shown they can move, and must not be punished for it.
3. **Fixed drop point** instead of the last corpse. The place is known, reachable and can be marked and lit.
4. **The vest is tagged.** `PrologueState` stores its item id. Pickup and equip compare ids, using the `equip` event the simulation already emits.
5. **Places gate prompts, not steps.** The six steps stay. A "place reached" flag per step decides between prompt and route line, so saves need only defaulted fields.
6. **Exit condition.** In the prologue, `exitOpen` needs the vest equipped. Other levels are unchanged.
7. **New Game builds a new simulation state** through the same path as a page load without a save, instead of patching fields one by one. Patching is what missed the inventory.
8. **One starter function.** `ensureStarterBootsSkill` goes. `starterInventory` makes the halberd only. Tests that need several weapons use a fixture kit in `tests/`.
9. **`PROLOGUE_CORRIDOR_SPEC` is removed.** Only tests read it, and it contradicts the real map (28 x 14, a baton instead of the vest).

## Risks

- **Seeds shift:** three fewer generated weapons change the loot stream, so seeded shop and drop tests may need new expected values. Check each one; do not update blindly.
- **Hard-coded markers:** `prologueMarkers.ts` draws nothing unless the grid is 45 x 16, and its chevrons only point east. It must read places from the level.
- **Camera:** walls at the corners may hide the player from the fixed 45 degree view. Check with screenshots before sign-off.
- **Field encounters** use fixed world positions; (26, 22.5) would fall inside the new bay. The prologue switches them off.
- **0 Scrip:** the first purchase needs Scrip from drops. Hostiles always drop some.

## Ownership

`src/game/hud/**` belongs to the UI polish session. Tasks 4.1 and 4.2 wait for its work to land.
