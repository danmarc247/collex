# Tasks: UI Skinning Foundation, Tactical HUD Polish, and Unified In-Game Options

## Implementation & Verification

- [x] 1.1 Create `src/game/hud/skinTokens.css` and `src/game/hud/skinRegistry.ts` defining the semantic `--ui-*` token contract (`industrial-noir`, `high-contrast-telemetry`, reduced-motion collapse, legacy `.hud` variable aliases) and runtime skin registration/application via `document.documentElement.dataset.uiSkin`.
- [x] 1.2 Wire `src/game/hud/slotRegistry.ts` and an Options-tab extension registry into `src/game/hud/index.ts`, reorganize the five tactical HUD anchor zones (`bc`, `tl`, `tr`, `tc`, `bl`) with non-overlapping responsive layout (`85%`–`125%` scale + `compactHud` mode), and expose `registerWidget` / `listWidgets` on `Hud`. (depends: 1.1)
- [x] 1.3 Upgrade `src/game/hud/settings.ts`, `src/game/hud/state.ts`, `src/game/hud/strings.ts`, and `src/game/contracts/index.ts` into the unified tabbed Options menu (**Display & Skin**, **Gameplay**, **Audio**, **Controls** with live keybind capture and Reset Defaults) and wire live input/audio/minimap/auto-pickup application in `src/engine/input.ts` and `src/game/game.ts`. (depends: 1.1, 1.2)
- [x] 1.4 Implement versioned `localStorage` persistence (`collex.uiOptions.v1`) with Zod validation, corrupt-payload fallback, and pre-first-frame skin/scale application in `src/game/storage.ts` (keeping `idb-keyval` compatibility). (depends: 1.3)
- [x] 1.5 Add unit tests covering scenarios S-01 through S-08 (`tests/unit/hud/skinRegistry.test.ts`, `tests/unit/hud/uiOptionsPersistence.test.ts`) and verify with `npm run typecheck`, `npm run architecture:check`, Biome, and Vitest. (depends: 1.1, 1.2, 1.3, 1.4)
