# Design: Variant A — Integrated Telemetry Console Dock

## Architecture

1. **Single Bottom-Center Console (`src/game/hud/actionDock.ts`)**:
   - Registered as a single HUD widget (`action-dock`) in `zone-bc` via `createHudSlotRegistry`.
   - Top rail (`16px` tall): compact Level badge (`LV04`), HP fill + tabular readout, Energy fill + tabular readout, and conditional Sector 2 thermal/heat-shield micro-bar.
   - Main row (`44px` tall): `[LMB] [RMB] [SPC] | [1] [2] [3] [4] | [Q STIM] | [I] [K]`.
   - Bottom edge (`4px` split hairline): Compliance (amber, left) and Friction (crimson, right) diegetic bars.
   - Each of the 4 configurable skill slots renders keycap (`1`–`4`), skill code/name, top-right EN cost (flips crimson with `data-insufficient-energy="true"` when `energy < cost`), conic cooldown sweep + tabular countdown, and charge pips. Clicking an occupied slot activates the skill; clicking an empty slot opens `[K]` Skill Loadout Configurator.
2. **Peripheral Compaction**:
   - `zone-bl` drops duplicate `stims.el` and bulky `bars`/`meters` cards when the unified dock is active (`[data-testid="hud-stims"]` lives on the dock's `Q` slot).
   - `zone-tl` `currencies.ts` renders a single compact horizontal ticker (`height <= 34px`).
   - `data-hud-context="hub" | "combat"` controls subtle idle opacity (`--ui-hud-idle-opacity`), forced to `1` in `high-contrast-telemetry`.
3. **Responsive 640×360 Parity**:
   - Under `@media (max-width: 780px), (max-height: 440px)`, skill slots collapse to compact keycap + 3-char code (`46×38px`), keeping total dock height `<= 54px` and preventing overlap with `zone-tl`, `zone-tr`, or `zone-bl`.
