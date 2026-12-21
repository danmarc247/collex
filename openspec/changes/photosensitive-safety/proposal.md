# Proposal: Photosensitive safety

## Why

The flickering city is a design pillar, and at present it exceeds the usual safety limit of three flashes per second (WCAG 2.3.1):

- `strobe` lights switch between full and 2 % every 4 ticks, which is 7.5 flashes per second; `dying` tubes stutter up to every 2 ticks (`src/engine/flicker.ts`).
- Every hit taken and every explosion adds a full-screen flash, also with reduced motion on. Continuous heat damage in Sector II currently triggers it almost every step (separate bug bead).
- Outpost tubes ignore reduced motion, and there is no warning.

This is a health risk, so it goes ahead of other polish.

## What Changes

- A limit on large-area light changes and full-screen flashes for everybody.
- A *Reduce flashing* setting that replaces flicker by slow dimming everywhere.
- A one-time notice before the title screen with that setting on it.

## Capabilities

### New Capabilities
- `photosensitive-safety`: flash limits, setting, notice.

### Modified Capabilities
- `feedback-effects`: *Reduced motion*. Flashes are now reduced as well.

## Out of scope

- Sliders for flash and shake strength (`hit-feedback-table`, `Collex-9gu.3.1`). The limits here apply after those sliders.
- Colour-blind modes (`Collex-miu8.7`).

## Open for the owner

- The strobe look becomes calmer: at most 3 flashes per second. Sign-off with a before and after clip.

## Impact

- `src/engine/flicker.ts`, `src/engine/look.ts`, `src/game/game.ts`, `src/game/view/level/hubLandmarks.ts`, `src/game/storage.ts`, `src/game/hud/settings.ts`. The tube sound follows the same function and stays in step.
- No new package or asset source.
