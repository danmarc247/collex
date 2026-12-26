# Proposal: No notice before the first start

## Why

The owner is the only player so far and does not need the warning about flashing lights (26 December 2026). It held up every fresh start and every REVIEW jump with one more click (Collex-px9u).

## What Changes

- The notice about flashing lights is gone. The first start and REVIEW jumps go straight to the game.
- *Reduce flashing* stays under Options, Display & Skin, and still starts on when the OS prefers reduced motion. All limits on flashes stay as they are.

## Capabilities

### Modified Capabilities
- `photosensitive-safety`: "First-start notice" is removed
- `ui-color-roles`: "Serif and glitch signature" no longer names the notice

## Impact

- `src/game/boot/index.ts`, `src/game/overlays/flashNotice.*` (deleted), `strings/settings.ts`, end-to-end helpers.
- If other people get to play the game, decide again whether a notice is wanted.
