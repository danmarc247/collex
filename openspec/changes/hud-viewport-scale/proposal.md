## Why

Bead `Collex-duc` (bug, priority 2). `src/game/hud/hud.css` sets `--hud-scale: 1` and `font-size: calc(14px * var(--hud-scale))`, and `src/game/hud/index.ts` writes the player's text size (0.85 to 1.3) into that variable. Nothing derives it from the viewport. Seen on 19 Dec 2026 (captures in `review/2026-12-19/character-screen/`):

- At 640x360 (the size of the end-to-end checks) the place banner covers the currencies panel, the hotbar covers the rating bar and the stims panel, and the weapon name overflows its hotbar button.
- At 3840x2160 the HUD is tiny: the character dialog is 1926x1254 px in the middle of the screen and the corner panels are barely readable.

The owner also asked that the interface "scale". `minimap-plus` and `character-screen` both wait for this bead before their small-size and 4K review steps.

## What Changes

- One scale derived from the viewport: `s_view = clamp(round1((min(w/1280, h/720))^0.6), 0.8, 2.0)`, written as part of `--hud-scale` (formula and worked examples in the spec).
- The existing text size multiplies it. A new setting "Interface scale" (Auto, 0.8 to 2.0 in 0.1 steps) replaces the derived part when the player picks a number.
- A compact layout when the scaled viewport is smaller than 1000 by 560 logical px: banner on one line, currencies as icon plus number, hotbar labels hidden, weapon name cut with an ellipsis.
- Named HUD regions (`data-hud-region`) that never overlap, checked by a browser test at five sizes and at text size 0.85 and 1.3.
- Dialogs stay inside the logical viewport.

## Capabilities

### New Capabilities
- `hud-viewport-scale`: the derived scale, the override, the compact layout, the no-overlap rule.

### Modified Capabilities
None.

## Out of scope

- The look of any panel (colours, fonts, borders) and the contents of the panels.
- 3D render resolution (`adaptiveResolution.ts`); only the HTML/CSS layer scales.
- Touch layouts.

## Impact

- New: `src/game/hud/viewportScale.ts` (pure function and the resize listener).
- Changed: `src/game/hud/index.ts` (the `--hud-scale` write), `src/game/hud/hud.css` (compact rules, region placement; this file is edited by other changes: start after they land), `src/game/hud/settings.ts` and `src/game/hud/strings.ts` (the new select), `src/game/hud/state.ts` and `src/game/storage.ts` (setting `uiScale`, default `'auto'`, zod schema with default so old saves load).
- Tests: `tests/unit/hud/viewportScale.test.ts`, `tests/browser/hudScale.browser.test.ts`.
- No new package. Closes `Collex-duc`. Look change: the owner signs off the three review sizes.
