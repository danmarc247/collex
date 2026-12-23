# Change: Skinnable & Expandable Skill Loadout Configurator

## Why

Players currently receive item-granted active skills (`1`–`4`) via auto-assignment in `src/sim/systems/skills.ts` and can trigger them on the read-only HUD bar (`src/game/hud/skillBar.ts`), while `src/sim/systems/skillCatalog.ts` and `src/sim/systems/chassisProfiles.ts` define richer active skills and progression perks. However, players have no in-game UI to view their full active skill pool, rebind or swap slots `1`–`4`, inspect detailed telemetry and augmentation modifiers, or persist manual hotbar bindings across saves. Additionally, `hudSync.ts` currently mirrors a local `SkillLoadoutState` rather than reading the live `Sim` loadout from `getSkillLoadout(sim)`.

## What Changes

- **Skill Loadout Configurator Overlay (`[K]` / HUD Skill Button):** Add a `skillLoadout` overlay state to `src/game/hud/overlayMachine.ts`, a `[K] SKILLS` trigger button on `src/game/hud/hotbar.ts`, and a modal configurator panel (`src/game/hud/skillLoadoutPanel.ts`) styled via `skinTokens.css` CSS custom properties with dark-noir fallbacks.
- **Active Skill Bar Assignment (`Slots 1–4` + Primary/Dash Display):** Render an interactive mirror of hotbar slots `1`–`4` alongside read-only Primary (`LMB`), Secondary (`RMB`), and Dash (`SPC`) slots. Players can assign unlocked Chassis Profile or item-granted skills, swap two slots, clear a slot, and rely on automatic swap-on-duplicate. Locked or unowned skills are blocked in both UI and `Sim` with explicit unlock-level or item-source messaging.
- **Skill Inspector & Augmentation Modifiers:** Selecting any skill displays its icon/glyph, category/archetype, damage multiplier, ailment/paint tags, cooldown, Energy cost, range/AoE radius, and active Skill Modifier / Augmentation nodes (fed by active Chassis Profile perks/keystones and an extensible provider registry for future passive trees or rune modifiers).
- **Live Hotbar & Save Sync:** Read live `getSkillLoadout(sim)` directly in `src/game/hudSync.ts` so configurator edits immediately update `skillBar.ts` and `Sim`, and persist active `1`–`4` slot bindings in `src/sim/save.ts`.
- **Extensible Skill-Category & Modifier Registry:** Provide a typed registry (`src/game/hud/skillProviderRegistry.ts`) so new skill categories and augmentation modifier sources register cleanly without modifying panel internals.

## Capabilities

### New Capabilities
- `ui-skill-loadout-configurator`: Interactive `[K]` skill loadout configurator overlay, active slot `1`–`4` assignment/swap/clear with duplicate prevention and lock gating, skill telemetry & augmentation modifier inspector, live hotbar/save sync, `skinTokens.css` theming, and provider extensibility.

### Modified Capabilities
- None (extends existing `skills.ts`, `save.ts`, `overlayMachine.ts`, `hotbar.ts`, and `hudSync.ts` without breaking existing `item-skill-bar` contracts).

## Packages & Assets

- **New packages:** None. Uses existing TypeScript, DOM helpers, `xstate`, `zustand`, and `zod`.
- **New asset sources:** None. Uses existing inline SVG glyphs / icon helpers and CSS custom properties.
- **AGENTS.md exceptions:** None.

## Out of Scope

- Implementing new active skill combat physics, hitboxes, or 3D VFX beyond existing `src/sim/systems/skills.ts` and `src/sim/systems/skillCatalog.ts`.
- Full passive skill tree allocation UI or rune socketing workbench (the inspector exposes read-only augmentation modifier slots and a provider hook for those future systems).
- Custom keybind remapping UI (slot keys remain `1`–`4`, toggle remains `K`).
- Multiplayer loadout synchronization (off per `GAME.md`).
