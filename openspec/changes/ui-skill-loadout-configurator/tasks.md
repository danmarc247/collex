# Tasks: Skinnable & Expandable Skill Loadout Configurator

## 1. Sim Skill Eligibility, Unified Loadout Sync, and Save Persistence
- [x] 1.1 Extend `src/sim/systems/skills.ts` (`SkillSourceSlot` with `'chassis'`, `resolveSkillEligibility()`, `listSkillPool()`) and enforce unlock/ownership gating for `assign_skill` in `src/sim/step.ts` while preserving auto-swap and `swap_skill_slots`.
- [x] 1.2 Add Zod-validated `skillLoadout` persistence to `src/sim/save.ts` (`ExtendedSaveData`, `SaveSchema`, `resolveSaveDefaults()`, `toSave()`, `applySkillLoadoutSave()`) and update `src/game/hudSync.ts` to project live `getSkillLoadout(sim)` directly into `HudState.skills`.

## 2. Overlay Machine, Hotbar Entry, and Extensible Provider Registry
- [x] 2.1 Register `'skillLoadout'` in `src/game/hud/overlayMachine.ts`, add `toggleSkillLoadout` to `src/game/hud/state.ts` and `src/game/hud/index.ts` (`[K]` hotkey), and add the `[K] SKILLS` button to `src/game/hud/hotbar.ts`.
- [x] 2.2 Implement `src/game/hud/skillProviderRegistry.ts` with typed `registerSkillCategoryProvider` and `registerSkillModifierProvider` registries plus built-in Chassis Profile and Item-Granted providers.

## 3. Skinnable Skill Loadout Configurator & Inspector UI
- [x] 3.1 Implement `src/game/hud/skillLoadoutPanel.ts` with the active bar mirror (`LMB`/`RMB`/`SPC` read-only + interactive `1`–`4` slots), click-to-assign/swap/clear controls, locked-skill messaging, and `--skin-*` (`skinTokens.css`) CSS custom properties with dark-noir fallbacks.
- [x] 3.2 Implement the Skill Inspector & Augmentation Modifier panel inside `src/game/hud/skillLoadoutPanel.ts` displaying icon/glyph, damage/ailment/paint tags, cooldown, Energy cost, range/AoE, and active/extensible augmentation modifier nodes.

## 4. Automated Unit & Browser Scenario Tests
- [x] 4.1 Add browser test for scenario: Toggle configurator via hotkey and HUD button.
- [x] 4.2 Add browser test for scenario: Dismiss configurator via Escape or mutually exclusive overlay.
- [x] 4.3 Add browser test for scenario: Render active slots 1 to 4 alongside Primary and Dash slots.
- [x] 4.4 Add unit test for scenario: Assign unlocked skill and clear slot.
- [x] 4.5 Add unit test for scenario: Auto-swap prevents duplicate assignment across slots 1 to 4.
- [x] 4.6 Add unit test for scenario: Swap two occupied slots directly.
- [x] 4.7 Add unit + browser test for scenario: Block assigning locked chassis skill with unlock level message.
- [x] 4.8 Add unit + browser test for scenario: Block assigning unowned item-granted skill with source message.
- [x] 4.9 Add browser test for scenario: Inspect skill telemetry, tags, and active augmentation modifiers.
- [x] 4.10 Add unit + browser test for scenario: Live hotbar updates immediately and persists across save and reload.
- [x] 4.11 Add browser test for scenario: Configurator respects skinTokens CSS variables and custom skill category provider.

## 5. Verification & Visual Evidence
- [ ] 5.1 Run `npm run verify` (typecheck, lint, unit, browser, build, e2e, `openspec validate --all`) and attach a `?forceWebGL=1` screenshot of the open Skill Loadout Configurator with an inspected skill and active hotbar mirror.
