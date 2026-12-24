# Proposal: A key bound by the player belongs to that action

## Why

The Controls tab accepts every key, but I, C, K, M and N were taken by the HUD before the action saw them, and V, G, B, T, L and P opened an outpost service in addition to the action. A player who bound attack to K got the skill loadout and never an attack (Collex-pabl). The key list on the pause screen dropped such keys without saying why.

## What Changes

- A key that the player binds to an action triggers only that action. The HUD panel or outpost service on it gives way; panels stay reachable by their buttons, services by walking up.
- C and I keep opening the inventory unless they are bound to something else.
- The key list on the pause screen shows the bound key at its action and leaves out the panel that lost it.

## Capabilities

### Modified Capabilities
- `input-bindings`: new requirement "A bound key belongs to its action"

## Impact

- `src/game/hud/hudKeys.ts` (new), `overlayInput.ts`, `controlsHelp.ts`, `src/game/game/hubAccess.ts`, `src/engine/bindings.ts`. The default keys do not change.
- No REVIEW jump: nothing looks different. To try it, bind a key under Settings, Controls.
