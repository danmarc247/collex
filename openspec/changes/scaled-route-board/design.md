## Approach

Map board choices to existing gates and optional encounters without extra menus. Add replay, reroute and return from a short side room near the last pack.

## Verification

Measure time to first fight and test gate parity, route continuity, seeds and rewards. Keep all state local to the character.

## Optional zone contracts

Overpopulation concentrates the same enemies into 30% denser packs for crafting materials. Blackout adds intermittent hazards with accessible warnings for Lenses and Cues. Hierarchy replaces ordinary enemies with elites for rare affixes. Recursion changes boss patterns for signatures. Corruption combines compatible enemy modifiers for Artifacts. Double relative weight within eligible reward pools and renormalize. Preserve boss restrictions, expected equipment count, XP and full clears. Use a character seed and completed replay count for offers. Keep ordinary replay one action away. Unlock compatible combinations after clears, with optional post-finale mastery and collectibles. No new entry fee or travel.

## Settled for implementation

The owner asked on 30 December 2026 to implement the whole roadmap. The lead session settled these points. The owner can reopen any of them.

- The board is part of the existing gate panels. Ordinary replay stays the first button and needs one action.
- Offers derive from character seed and completed replay count. A contract is chosen at deployment and lives with the zone run, so resume keeps it.
- The fifteen zones keep 150 to 200 enemies per floor. Overpopulation moves the same enemies into denser packs.
- Reward targets change relative weights inside the eligible pool. They add no roll, no XP and no item.
- The optional side room reuses the point-of-interest placement near the last pack. It holds one of breach, defence or salvage.
- One module, `src/sim/systems/replayContracts`, owns contract state and answers what is active. Rivals, blackout routes, partners and repairs read it.
