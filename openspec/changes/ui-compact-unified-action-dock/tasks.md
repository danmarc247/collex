# Tasks: Compact HUD & Unified Action + 4-Skill Dock

- [x] 1.1 Add `--ui-dock-*` and `--ui-hud-idle-opacity` tokens to `src/game/hud/skinTokens.css` and persist `hudAutoFade` in `src/game/hud/state.ts`, `src/game/hud/settings.ts`, and `src/game/storage.ts`
- [x] 1.2 Implement `src/game/hud/actionDock.ts` fusing the compact vitals rail, core actions (`LMB`, `RMB`, `SPC`), 4 configurable skill slots (`1`–`4`), Stim (`Q` with `[data-testid="hud-stims"]`), utility stubs (`I`, `K`), and split compliance/friction hairline
- [x] 1.3 Wire `actionDock` into `src/game/hud/index.ts`, remove duplicate `zone-bl` `stims`, add `data-hud-context="hub" | "combat"`, and compact `currencies.ts` + `hud.css` + `minimap.css`
- [x] 1.4 Add unit tests in `tests/unit/hud/actionDock.test.ts` verifying unified dock DOM structure, skill energy/cooldown/empty-slot triggers, single `[data-testid="hud-stims"]`, and skin/context attributes
- [x] 1.5 Run typecheck, lint, architecture check, HUD unit tests, and build verification
