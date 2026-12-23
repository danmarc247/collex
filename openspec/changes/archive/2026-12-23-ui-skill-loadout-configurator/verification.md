# Verification Traceability: ui-skill-loadout-configurator

Verified test suites:
- Unit suite: `tests/unit/hud/skillLoadoutConfigurator.test.ts` (`src/sim/systems/skills.ts`, `src/sim/step.ts`, `src/sim/save.ts`, `src/game/hud/skillLoadoutPanel.ts`, `src/game/hud/skillProviderRegistry.ts`)
- Wiring suite: `tests/unit/hud/skillLoadoutWiring.test.ts` (`src/game/hud/overlayMachine.ts`, `src/game/hud/hotbar.ts`, `src/game/hudSync.ts`, `src/game/hud/index.ts`, `[K]` / `[K] SKILLS` / `[C]` hotkeys, live `getSkillLoadout(sim)` projection, `assign_skill` / `swap_skill_slots` command dispatch)
- Existing regression suites: `tests/unit/hud/overlayMachine.test.ts`, `tests/unit/hud/hudWiring.test.ts`

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Toggle configurator via hotkey and HUD button | `tests/unit/hud/skillLoadoutWiring.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Dismiss configurator via Escape or mutually exclusive overlay | `tests/unit/hud/skillLoadoutWiring.test.ts`, `tests/unit/hud/overlayMachine.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Render active slots 1 to 4 alongside Primary and Dash slots | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Assign unlocked skill and clear slot | `tests/unit/hud/skillLoadoutConfigurator.test.ts`, `tests/unit/hud/skillLoadoutWiring.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Auto-swap prevents duplicate assignment across slots 1 to 4 | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Swap two occupied slots directly | `tests/unit/hud/skillLoadoutConfigurator.test.ts`, `tests/unit/hud/skillLoadoutWiring.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Block assigning locked chassis skill with unlock level message | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Block assigning unowned item-granted skill with source message | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Inspect skill telemetry, tags, and active augmentation modifiers | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Live hotbar updates immediately and persists across save and reload | `tests/unit/hud/skillLoadoutConfigurator.test.ts`, `tests/unit/hud/skillLoadoutWiring.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |
| Configurator respects skinTokens CSS variables and custom skill category provider | `tests/unit/hud/skillLoadoutConfigurator.test.ts` | `Collex-n8ag.*` | passed 2026-12-20 |

## Integrated review on 23 December 2026

At `614720f0` the integrated run passed 5,096 unit, 907 Chromium and
104 Playwright tests, with the preview stage resumed on the same build.
Playwright test 99 opened the inspector, checked the metrics, modifiers,
four slots and fixed actions, and captured the [WebGL 2 skill mirror](../../../../docs/engineering/media/decisions/ui_improved_skill_loadout_configurator.png).
At `67cf9784` all 44 focused HUD and wiring tests passed. No HUD code
changed between the runs.
