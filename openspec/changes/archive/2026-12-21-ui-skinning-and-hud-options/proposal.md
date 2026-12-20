# Proposal: UI Skinning Foundation, Tactical HUD Polish, and Unified In-Game Options

## Why

Collex's HUD (`src/game/hud/`) currently hardcodes palette values across `hud.css` and inline style helpers, mixes a flat single-column settings modal (`settings.ts`) with unmounted slot registry infrastructure (`slotRegistry.ts`), and lacks runtime theme switching, compact HUD scaling, minimap opacity, audio mute/music volume, auto-pickup scrip preference, and interactive keybind remapping. As the game grows, every new widget or preference currently requires editing core HUD files directly.

## What Changes

1. **Skinnable & Expandable UI Foundation**
   - Introduce `src/game/hud/skinTokens.css` defining semantic CSS custom-property tokens for surfaces, borders, typography, accent/rarity/status colors, spacing, radii, and motion durations, with aliases preserving compatibility for existing HUD classes.
   - Introduce `src/game/hud/skinRegistry.ts` managing named skins (`industrial-noir` default, `high-contrast-telemetry`, plus runtime `registerSkin(...)`) applied via `document.documentElement.dataset.uiSkin`.
   - Wire and extend the typed HUD Panel/Slot Extension Registry (`src/game/hud/slotRegistry.ts` + options-tab registration) into `src/game/hud/index.ts` and `src/game/hud/settings.ts` so future HUD widgets and options tabs mount cleanly without editing core HUD files.
2. **In-Game Tactical HUD Polish**
   - Organize the five active HUD anchor zones into non-overlapping tactical regions: `bc` (HP/Energy/Skill Bar/XP cluster), `tl` (Zone & Objective/Currencies), `tr` (Minimap safe zone), `tc` (Boss Bar & banners), and `bl` (Active Buff/Ailment chips & stims).
   - Support responsive HUD scaling (`85%`–`125%` via `--hud-scale`) and a toggleable compact mode (`data-hud-compact="true"`) that prevents zone collisions across desktop and compact viewports.
3. **Unified In-Game Options Menu (`[ESC]` → Options)**
   - Upgrade `src/game/hud/settings.ts` into a keyboard-accessible tabbed Options dialog: **Display & Skin**, **Gameplay**, **Audio**, and **Controls**.
   - Persist all options cleanly in `localStorage` (`collex.uiOptions.v1`, Zod-validated, SSR/private-mode safe) and apply changes live without reloading.

## Capabilities Touched

- `ui-skinning-and-hud-options` (added)

## Impact & Dependencies

- **New packages or asset sources:** None. Uses existing TypeScript, Zod, CSS custom properties, and self-hosted fonts.
- **AGENTS.md compliance:** No rules broken. Simulation (`src/sim`) remains DOM-free; HUD reads only from the Zustand store and dispatches via `HudIntents`.
- **Out of scope:** Procedural music synthesis (Music slider controls only gain on the existing owner-MP3 `musicPlayer` hook), multiplayer settings, localization beyond existing `strings.ts`, and 3D scene-graph UI elements.
