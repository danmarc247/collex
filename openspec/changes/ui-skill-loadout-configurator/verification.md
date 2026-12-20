# Verification Traceability: ui-skill-loadout-configurator

Planned test targets (created when implementation begins — see `tasks.md` 4.1–4.11 and 5.1):
- Unit suite: `skillLoadoutConfig` (`src/sim/systems/skills.ts`, `src/sim/step.ts`, `src/sim/save.ts` — unlock/ownership eligibility, assign/clear/swap/auto-swap, save/reload round-trip)
- Browser suite: `skillLoadoutPanel` (`src/game/hud/skillLoadoutPanel.ts`, `src/game/hud/overlayMachine.ts`, `src/game/hud/hotbar.ts`, `src/game/hud/skillBar.ts`, `src/game/hud/skillProviderRegistry.ts` — `[K]` / button toggle, Escape/mutual exclusion, Primary/Dash + `1`–`4` mirror, locked messaging, inspector telemetry & augmentation nodes, live hotbar sync, `skinTokens.css` variables, custom provider extensibility, `?forceWebGL=1`)

| Scenario | Verification | Bead | Evidence |
|---|---|---|---|
| Toggle configurator via hotkey and HUD button | Planned browser test (`skillLoadoutPanel`) | TBD | Pending implementation |
| Dismiss configurator via Escape or mutually exclusive overlay | Planned browser test (`skillLoadoutPanel`) | TBD | Pending implementation |
| Render active slots 1 to 4 alongside Primary and Dash slots | Planned browser test (`skillLoadoutPanel`) | TBD | Pending implementation |
| Assign unlocked skill and clear slot | Planned unit test (`skillLoadoutConfig`) | TBD | Pending implementation |
| Auto-swap prevents duplicate assignment across slots 1 to 4 | Planned unit test (`skillLoadoutConfig`) | TBD | Pending implementation |
| Swap two occupied slots directly | Planned unit test (`skillLoadoutConfig`) | TBD | Pending implementation |
| Block assigning locked chassis skill with unlock level message | Planned unit + browser test (`skillLoadoutConfig`, `skillLoadoutPanel`) | TBD | Pending implementation |
| Block assigning unowned item-granted skill with source message | Planned unit + browser test (`skillLoadoutConfig`, `skillLoadoutPanel`) | TBD | Pending implementation |
| Inspect skill telemetry, tags, and active augmentation modifiers | Planned browser test (`skillLoadoutPanel`) | TBD | Pending implementation |
| Live hotbar updates immediately and persists across save and reload | Planned unit + browser test (`skillLoadoutConfig`, `skillLoadoutPanel`) | TBD | Pending implementation |
| Configurator respects skinTokens CSS variables and custom skill category provider | Planned browser test (`skillLoadoutPanel`) | TBD | Pending implementation |
