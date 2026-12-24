# Proposal: Key hints follow the bindings

## Why

A player can rebind every action, but texts named fixed keys: the hint strip, the skill loadout, an item line and the pause list still did after Collex-kb50. After rebinding they were wrong (Collex-tlo7).

## What Changes

- Every text and key mark of the HUD shows the key that works now. A panel whose key was taken by an action shows no key.
- The hint strip keeps its ten hints and its default wording.
- The character screen spec describes where the value and range of an affix are really shown: in the item details, not on the slot cards.

## Capabilities

### Modified Capabilities
- `input-bindings`: new requirement "Key hints follow the bindings"
- `hud-widgets`: "Controls hint strip" follows the bindings
- `ui-skill-loadout-configurator`: "Active skill bar mirror and Primary/Dash display" shows live keys
- `character-screen`: "Slot cards" matches the unified sheet

## Impact

- `src/game/hud/keyHints.ts`, `keyMarks.ts`, `skillLoadoutTiles.ts` (new), `hints.ts`, `controlsHelp.ts`, `skillLoadoutPanel.ts`, `inventory/itemLines.ts`, `strings/`.
- REVIEW jumps `immune-boss` and `map-memory` for visible changes that had none; `burst` and `loot-filter` name what else to judge. The key texts look the same with default keys.
