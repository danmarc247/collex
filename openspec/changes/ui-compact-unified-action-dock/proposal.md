# Proposal: Compact HUD & Unified Action + 4-Skill Dock

## Why

During active play, `zone-bc` stacks two separate framed bars (`skillBar` and `hotbar`, ~150–170px tall) while `zone-bl` duplicates the `stims` widget alongside a tall vitals/meters stack (~230–310px tall) and `zone-tl` stacks currencies across three rows (~95px tall). Together this crowds the lower playfield, obscures combat floor telegraphs and paint, and overflows the `640×360` automated test viewport.

## What Changes

- Introduce **Variant A ("Integrated Telemetry Console Dock")**: a single compact bottom-center console (`src/game/hud/actionDock.ts`) that fuses a slim vitals rail (Level, HP, Energy, Sector 2 thermal gauge) directly above one unified horizontal row containing core actions (`LMB`, `RMB`, `SPC`), the **4 configurable skills (`1`–`4`)**, Stim (`Q`), and compact utility stubs (`I`, `K`).
- Deduplicate `stims` by removing the redundant `zone-bl` stims widget while preserving `[data-testid="hud-stims"]` on the dock's `Q` slot.
- Compact peripheral chrome: single-row inline currency ticker in `zone-tl`, compact hairline compliance/friction bar on the dock's bottom edge, hover-reveal minimap zoom controls and single-line coord chip, and `data-hud-context="hub" | "combat"` idle auto-fade (disabled in `high-contrast-telemetry` for WCAG AAA).
- Extend `skinTokens.css` with `--ui-dock-*` and `--ui-hud-idle-opacity` semantic tokens and persist `hudAutoFade` in `collex.uiOptions.v1`.

## Impact

- Affected code: `src/game/hud/actionDock.ts` (new), `src/game/hud/index.ts`, `src/game/hud/hud.css`, `src/game/hud/skinTokens.css`, `src/game/hud/currencies.ts`, `src/game/hud/minimap/minimap.css`, `src/game/hud/state.ts`, `src/game/hud/settings.ts`, `src/game/storage.ts`.
- Affected tests: new `tests/unit/hud/actionDock.test.ts` plus existing HUD/E2E tests.
- Visual/feel change: requires owner visual sign-off (`AGENTS.md` rule 13) before final approval.
