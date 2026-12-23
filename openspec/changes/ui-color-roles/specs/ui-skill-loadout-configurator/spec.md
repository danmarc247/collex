## MODIFIED Requirements

### Requirement: Live hotbar sync, save persistence, skinning, and provider extensibility
Changes made in the configurator SHALL immediately update the live action dock and `Sim` active skill slots on the next frame, SHALL persist across `toSave()` and `applySave()` reloads, SHALL style via `skinTokens.css` CSS custom properties with noir fallbacks, and SHALL support registering new skill categories and modifier providers without modifying core panel code.

#### Scenario: Live hotbar updates immediately and persists across save and reload
- **WHEN** the player rebinds slots `1`–`4` in the configurator, advances one frame, exports save JSON via `toSave(sim)`, and hydrates a fresh `Sim` via `applySave()`
- **THEN** the live action dock immediately reflects the new slot order on the next frame, and the reloaded `Sim` restores the exact same `1`–`4` slot bindings for all still-eligible skills

#### Scenario: Configurator respects skinTokens CSS variables and custom skill category provider
- **WHEN** custom `--ui-*` CSS custom properties are defined on `:root` and a third-party skill category provider is registered via `registerSkillCategoryProvider`
- **THEN** the configurator panel consumes the `--ui-*` token values and renders the custom category tab/section and its skills without modifying `skillLoadoutPanel.ts`
