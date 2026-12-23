# Design

- **Every Sector:** the generator does not know the Sector of a drop, and items travel between Sectors. A second set of late-game texts would need that knowledge, so one clean set is used.
- **Same rolls:** pools keep their size and templates keep their placeholders in the same order. A seed gives the same items as before.
- **Saves:** `src/sim/items/renamedItems.ts` maps earlier names when a save is read. The flavour sentence of a saved item stays as it was saved.
- **Ids:** `budget_cut`, `second_take`, `cut_to_black` and `prop_brick` stay, because saves refer to them and players do not see them.
