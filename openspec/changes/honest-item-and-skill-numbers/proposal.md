# Proposal: Honest item and skill numbers

## Why

The numbers players use to choose gear and skills are partly wrong or missing:

- Item comparison ignores calibration and counts conditional affixes as always active (`src/game/hud/itemview.ts`). A calibrated weapon looks weaker than it is, and a worse item gets a green arrow.
- The character sheet leaves out chassis and passive bonuses that combat uses (`src/game/hud/character/model.ts`).
- Skill tooltips say `2.35x` instead of damage.
- Benches show no price before the click, and affix ranges exist only in a module nothing uses.

In a loot game a wrong arrow makes the player throw away the better item.

## What Changes

- One calculation, taken from the simulation, feeds sheet, comparison and tooltips.
- Skills show damage per hit and per second with the current gear.
- Conditional bonuses are listed separately with their condition.
- Every bench button shows its price and whether it is affordable.
- Affixes show their possible range.

## Capabilities

### New Capabilities
- `honest-numbers`: one source for displayed values, comparison, skill damage, prices, ranges.

### Modified Capabilities
- None.

## Out of scope

- The layout of the character sheet (`gorgeous-character-sheet-and-inventory`; its task 1.8 for ranges is replaced by this change).
- Changes to combat formulas.

## Impact

- New read-only function in `src/sim/items/` or `src/sim/systems/combat.ts`; `src/game/hud/itemview.ts`, `src/game/hud/character/model.ts`, `src/game/hud/skillLoadoutPanel.ts`, `src/game/hud/itemActions.ts`, `src/game/hud/dubbing.ts`.
- No new package or asset source.
