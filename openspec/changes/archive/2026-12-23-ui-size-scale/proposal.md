## Why

The owner asked for one system of padding, margin, width and height across dialogs and panels. Measured on 23 December 2026, dialog text grows with the interface scale but most boxes, padding and buttons are fixed pixels. At 3840x2160 Settings is 640 px wide with 26.6 px text, about 46 characters per line against 88 at 1280x720, and its tabs wrap. The skill loadout and conversation text stay at 14 px at every resolution. The stylesheets use 47 different spacing values.

## What Changes

- One token file holds spacing, text, control height and dialog width steps. Every step is multiplied by `--hud-scale`.
- Dialogs, station panels, conversation, character sheet, skill loadout and world map take their spacing from those tokens.
- Dialogs use one of the named widths, so a line of text holds a similar number of characters at every resolution.
- A unit test rejects raw pixel spacing in dialog stylesheets.
- `DESIGN.md` documents the scale.

## Capabilities

### New Capabilities

- `ui-size-scale` governs spacing, text, control and dialog sizes in the HTML interface.

## Impact

CSS under `src/game/hud` and the title dialog's inline width. No new package. No change to the simulation, saves or balance.

Out of scope: the action dock, minimap, vitals and other in-play HUD widgets, whose layout the owner approved on 23 December, and the debug menu.
