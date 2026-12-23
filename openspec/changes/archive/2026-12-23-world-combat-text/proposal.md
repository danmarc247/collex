## Why

Flat DOM damage popups disconnect from 3D combat depth and lack clear hierarchy for critical hits, elite/boss takedowns, environmental blasts, and high-tier drops. Collex needs WebGPU-native 3D floating combat text and event banners synced to `DESIGN.md` typography and rarity tokens, gated by a persisted `combatText` setting.

## What Changes

- Add `WorldTextLayer` (`src/game/view/fx/worldText.ts`): pooled `THREE.Sprite` + `SpriteNodeMaterial` + `512×128` `CanvasTexture` world-space text callouts with zero per-hit GPU allocations.
- Support six visual styles (`hit`, `crit`, `hurt`, `event`, `boss`, `loot`) with `Inter` / `IBM Plex Mono` Swiss telemetry typography, `#000000` redaction backing bars on special events, and Standard 6-Tier rarity colors (`TIER_COLORS`) for Tier 3–6 drops.
- Wire simulation events in `src/game/view/fx/index.ts` (`hit`, `death`, `explosion`, `static`, `drop`, `exitOpen`, `level`).
- Add a `combatText` boolean setting (default `true`) persisted in `src/game/storage.ts`, exposed in Settings (`src/game/hud/settings.ts`), and synced to both 2D HUD floats (`src/game/hud/floats.ts`) and 3D `WorldTextLayer` (`src/game/view/actors/index.ts`).

## Capabilities

### New Capabilities
- `world-combat-text`: WebGPU-native pooled 3D floating hit numbers, special event callouts, rarity drop banners, motion curves, and the `combatText` settings toggle.

### Modified Capabilities
None.

## Out of scope

- Changing simulation damage, critical hit, or loot generation formulas in `src/sim/`.
- Adding custom font download bundles solely for 3D sprites beyond the already-loaded `Inter` / `IBM Plex Mono` / `Noto Sans` stack.
- Localized translations of 3D callout labels beyond English (`GAME.md` language scope).

## Impact

- Code: `src/game/view/fx/worldText.ts`, `src/game/view/fx/index.ts`, `src/game/view/types.ts`, `src/game/view/actors/index.ts`, `src/game/game.ts`, `src/game/storage.ts`, `src/game/hud/state.ts`, `src/game/hud/settings.ts`, `src/game/hud/strings.ts`, `src/game/hud/floats.ts`.
- No new packages, no new assets.
- Tests to add: `tests/unit/view/worldText.test.ts`, `tests/browser/worldText.browser.test.ts`.
