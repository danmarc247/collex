## Why

Bead `Collex-0ru` (owner request): the menus are separate dialogs that the HUD opens and closes one by one. `src/game/hud/overlayMachine.ts` is an XState machine of five flat states (`none`, `inventory`, `settings`, `worldMap`, `debug`). The title, pause, death and station dialogs are driven by `HudState.flow` and `openStation` instead, and the Escape rule in `src/game/hud/index.ts` knows each of them by hand. Settings opened from the title screen cannot return to the title in a general way, there is no notion of "the screen below", and a new screen (key rebinding, loot filter) has to touch the HUD entry point in three places. `kinetic-editorial-ui` already specifies how a screen moves in (190 ms glitch entrance, reduced-motion bypass); nothing specifies how screens stack, which one has focus and what Escape does.

## What Changes

- One screen stack for title, pause, dead, settings (with its tabs), inventory, station panels, world atlas, confirm dialogs and the debug view. A pure reducer (`push`, `pop`, `replace`, `clear`) holds the stack; the DOM follows it.
- Only the top screen takes input. Screens below stay mounted but inert and dimmed. Escape pops one screen. Focus is trapped in the top screen and returns to the element that opened it when it pops.
- Gamepad menu input: the D-pad and left stick move focus, A activates, B goes back. Keyboard: arrows, Home and End, Enter, Escape (as today, now through the stack).
- Screens are described by data (id, root, `pausesSim`, `rootless`) and talk to the game through callbacks, never through imports of each other.
- Motion keeps the `kinetic-editorial-ui` entrance; this change adds the rule that reduced motion and test mode make push and pop take effect in the same frame.
- Look: the game's tech-glitch language stays: black panels, 1 px hairlines, one crimson or cyan accent per screen, a 2 px cyan focus ring, no glow. Nothing is restyled by this change.

## Capabilities

### New Capabilities
- `menu-screen-stack`: the stack, Escape and focus rules, menu input from keyboard and gamepad, motion and look limits.

### Modified Capabilities
None. The `story` and `growth-curves` specs are not touched. `kinetic-editorial-ui` and `grittify-brutalist-look` stay as they are; this change reuses their motion and look rules.

## Out of scope

- Redesigning any screen's content. Key rebinding (`key-rebinding`) and loot filter (`loot-filter`) are separate changes that add screens to the stack.
- A new HUD scale (`hud-viewport-scale`), new artwork (`interface-glyphs`).
- Touch input and a mouse-hover focus model beyond what exists.

## Impact

- New: `src/game/hud/menu/stack.ts` (pure reducer), `src/game/hud/menu/stackView.ts` (DOM binding, focus, inert), `src/game/hud/menu/menuInput.ts` (focus moves from keys and pad).
- Changed: `src/game/hud/index.ts` (Escape rule and open state go through the stack), `src/game/hud/overlayMachine.ts` (removed after migration; `tests/unit/hud/overlayMachine.test.ts` ported), `src/game/hud/dialog.ts` (focus return moves to the stack), `src/game/hud/menus.ts`, `src/game/hud/settings.ts`, `src/engine/input.ts` (pad menu edges).
- No new package. `xstate` stays installed for the flow machine; the overlay machine is its only HUD user and `libraryRegistry` is updated if that use ends.
- Look and feel: no visual change is intended; the owner signs off that nothing moved.
