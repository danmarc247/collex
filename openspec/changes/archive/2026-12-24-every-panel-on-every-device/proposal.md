## Why

The accessibility review of 24 December 2026 (Collex-u7qe) found that the keys C, K, M and N could not be moved, and that a gamepad player could not reach the skill loadout or either map.

## What Changes

- Three new actions, `skills`, `map` and `atlas`, for keyboard and gamepad. `inventory` gets C as its second key.
- The fixed table of HUD keys goes away; panels, hints and the key list read the bindings.
- Older stored layouts keep what the player chose.

## Impact

Spec input-bindings. `src/engine/bindings.ts`, `src/engine/input.ts`, `src/game/hud/{hudKeys,keyHints,controlsHelp,controlsScreen,overlayInput}.ts`.
