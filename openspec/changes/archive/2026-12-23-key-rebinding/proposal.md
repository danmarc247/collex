## Why

Bead `collex-u3d.13`: the action map, volumes, reduced motion, subtitles, text size and quality are built and saved (`src/engine/input.ts`, `src/game/storage.ts`). Two things are open: no UI to rebind keys, mouse buttons or gamepad buttons, and no automated accessibility check of the menus (`@axe-core/playwright` is not installed). The `ui-input-accessibility` skill asks for both.

Today `DEFAULT_BINDINGS` is data (`Record<ActionName, string[]>`, `KeyboardEvent.code` values and `Mouse0..2`), but `createInput` builds its code-to-action lookup once and never again, the gamepad buttons are hard-coded in `pollGamepad` (A or RT attack, B or LB dodge, X interact, Y or RB stim, Back inventory, Start pause), and `Settings` has no place for bindings.

## What Changes

- Bindings become a setting: `bindings` (keyboard and mouse) and `padBindings` (gamepad buttons), validated with zod, with defaults equal to today's. `createInput` gets `setBindings()` so a change applies at once without recreating input.
- A Controls tab in settings (a screen on the `menu-screen-stack` stack) lists the 12 actions with their bindings; selecting a slot starts capture ("press a key, button or mouse button; Escape cancels"), up to 3 keyboard or mouse bindings and up to 2 gamepad buttons per action.
- Conflict handling: binding an input already used by another action asks Swap, Replace or Cancel. An action can never be left with zero bindings.
- Reserved inputs: Escape (pause, back) and the mouse buttons the click-to-move and orbit controls use (`Mouse0`, `Mouse1`, `Mouse2`) are shown locked. Menu navigation keys are fixed and not listed.
- Reset to defaults per action and for all (confirm screen).
- Persistence with the other settings; unknown or invalid entries are dropped, missing actions fall back to defaults.
- An automated axe check (`@axe-core/playwright@4.14.1`, MPL-2.0, free) of the title, pause, settings, controls, inventory, character tab and one station panel at 1280x720 and 640x360 on `?test=1&forceWebGL=1`.

## Capabilities

### New Capabilities
- `key-rebinding`: the bindings setting, capture, conflicts, reserved inputs, reset, persistence, the Controls tab and the axe check.

### Modified Capabilities
None.

## Out of scope

- Rebinding menu navigation (arrows, Enter, Tab; pad D-pad, A and B in menus).
- Analog stick remapping, sensitivity, dead zones, touch controls.
- Chorded or sequence bindings, per-weapon bindings, gamepad vibration.
- Localised key names beyond what `KeyboardEvent.code` and `navigator.keyboard.getLayoutMap()` give.

## Impact

- New: `src/engine/bindings.ts` (pure: schema, defaults, conflict logic, labels), `src/game/hud/controlsScreen.ts`, `src/game/hud/controls.css`, `tests/e2e/a11y.spec.ts`.
- Changed: `src/engine/input.ts` (`setBindings`, `capture`, pad table as data), `src/game/hud/state.ts`, `src/game/storage.ts`, `src/game/hud/settings.ts`, `src/game/hud/strings.ts`, `src/game/game.ts` (apply bindings on load and on change), `package.json` (devDependency).
- Package added: `@axe-core/playwright@4.14.1` (dev only, named in the AGENTS.md default picks; it does not touch the renderer).
- Tests: `tests/unit/bindings.test.ts`, `tests/browser/controls.browser.test.ts`.
- Look: the tab reuses existing settings styling; the owner signs off the screen.
