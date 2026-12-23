# Design: Skinnable & Expandable Skill Loadout Configurator

## Applicable Skills & Rules

This design adheres to [AGENTS.md](../../../../AGENTS.md) and applies the following project skills:
- `.agents/skills/ui-input-accessibility`: Modal focus management, keyboard navigation, ARIA roles/labels, reduced-motion compliance, and HTML/CSS HUD architecture.
- `.agents/skills/game-systems`: Pure deterministic `src/sim/` commands, fixed-step simulation invariants, and Zod-validated save persistence.
- `.agents/skills/spec-workflow` & `.agents/skills/test-strategy`: Scenario-to-test traceability across Node unit tests and Chromium browser tests.
- `.agents/skills/verify-game`: `npm run verify` and `?forceWebGL=1` visual verification.

## Systems Touched

| Layer | Files | Responsibility |
|---|---|---|
| `src/sim/` (pure, no Three/DOM) | `src/sim/systems/skills.ts` | Extend `SkillSourceSlot` with `'chassis'`; add pure `resolveSkillEligibility()` and `listSkillPool()` bridging equipped item/socket grants (`SKILL_DEFS`) and Chassis Profile skill unlocks; preserve `assignSkill()` auto-swap and `swapSkillSlots()`. |
| `src/sim/` | `src/sim/step.ts` | Enforce unlock/ownership eligibility on `assign_skill` commands before mutating `getSkillLoadout(sim)`; reject locked/unowned skills deterministically without mutating slots. |
| `src/sim/` | `src/sim/save.ts` | Add optional `skillLoadout` (`[SkillId \| null, SkillId \| null, SkillId \| null, SkillId \| null]`) to `ExtendedSaveData`, `ResolvedSaveData`, `SaveSchema`, `toSave()`, and `applySkillLoadoutSave()` (re-validated against equipped items and chassis unlock level on load). |
| `src/game/` (HUD & sync) | `src/game/hud/overlayMachine.ts` | Add `'skillLoadout'` to `OverlayKind`, `OVERLAY_KINDS`, `GAMEPLAY_BOUND_OVERLAYS`, and `TOGGLE_SKILL_LOADOUT` transitions. |
| `src/game/` | `src/game/hud/state.ts` | Add `toggleSkillLoadout(open?: boolean)` to `HudIntents`; extend `HudState` with optional read-only `chassisProfile` / `skillPool` snapshot fields as needed. |
| `src/game/` | `src/game/hud/hotbar.ts` | Add clickable `[K] SKILLS` button next to `[I] GEAR` calling `intents.toggleSkillLoadout()`. |
| `src/game/` | `src/game/hud/skillProviderRegistry.ts` | New pure registry for skill categories (e.g., `chassis`, `item_granted`, and future categories) and augmentation modifier providers (e.g., active Chassis Profile perks/keystones, future passive tree / rune nodes). |
| `src/game/` | `src/game/hud/skillLoadoutPanel.ts` | New skinnable modal configurator component: active bar mirror (`LMB`, `RMB`, `SPC` read-only + interactive `1`–`4` slots), categorized skill pool grid, lock/source badges, and skill telemetry + augmentation modifier inspector. |
| `src/game/` | `src/game/hud/index.ts` | Wire `[K]` keybind (when not typing in a form field and during `'playing'` flow), mount `skillLoadoutPanel`, connect to `overlayMachine` (`data-overlay="skillLoadout"`), and expose `toggleSkillLoadout()`. |
| `src/game/` | `src/game/hudSync.ts` | Replace the disconnected local `createSkillLoadout()` copy with a read-only projection of live `getSkillLoadout(sim)` (dirty-checked by slot skill IDs, cooldowns, charges, activeSlot, and energy) so `skillBar.ts` and `skillLoadoutPanel.ts` reflect `assign_skill` / `swap_skill_slots` immediately on the next frame. |

No changes are required under `src/engine/`.

## Key Architectural Decisions

### 1. Single Source of Truth for Active Skill Slots (`Sim` -> `hudSync` -> `skillBar` & `skillLoadoutPanel`)
Currently, `src/sim/step.ts` mutates `getSkillLoadout(sim)` while `src/game/hudSync.ts` maintains its own private `createSkillLoadout()` instance synced only on equipment changes. That split causes manual `assign_skill` and `swap_skill_slots` commands to diverge from the HUD.
- **Decision:** `hudSync.ts` reads `getSkillLoadout(sim)` as read-only data and projects a dirty-checked `SkillBarViewModel` into `HudState.skills`. The configurator never mutates ECS or `SkillLoadoutState` directly; it emits `intents.command({ type: 'assign_skill', slot, skillId })` and `intents.command({ type: 'swap_skill_slots', a, b })`, which execute deterministically in `step()`.

### 2. Dual-Layer Eligibility Gating (Sim + UI)
Both Chassis Profile skills (gated by character level against `CHASSIS_MID_STAGE_LEVEL` / `CHASSIS_ENDGAME_STAGE_LEVEL` or profile unlock level) and item-granted skills (gated by whether an equipped item or socketed lens/cue currently grants the skill) share one eligibility contract:
```ts
export interface SkillEligibility {
  readonly skillId: string;
  readonly sourceKind: 'chassis' | 'item';
  readonly unlocked: boolean;
  readonly lockReason: string | null; // e.g. "Requires Level 6 (Vanguard Breacher)" or "Requires equipped gear granting Rail Overwatch"
  readonly sourceLabel: string;       // e.g. "Chassis: Vanguard Breacher" or "Equipped Weapon: Rail Rifle"
  readonly sourceItemId: number | null;
  readonly sourceSlot: SkillSourceSlot | null;
}
```
- **Sim enforcement:** `step.ts` validates `assign_skill` via `resolveSkillEligibility()`. Locked or unowned skills are ignored cleanly with no state mutation.
- **UI feedback:** Locked skills remain selectable in the catalog for inspection, display a lock badge and `lockReason` banner, and disable the "Assign to Slot" action (emitting `intents.uiSound('deny')` if attempted).
- **Duplicate prevention:** Existing `assignSkill()` in `src/sim/systems/skills.ts` already detects if `skillId` is bound in another slot and calls `swapSkillSlots()`. The configurator preserves and surfaces this auto-swap behavior.

### 3. Skill Inspector & Expandable Augmentation Modifier Model
The inspector renders structured telemetry for any selected skill (from `SKILL_DEFS` and/or `ACTIVE_SKILL_CATALOG` metadata):
- Header: icon/glyph, skill name, category & archetype badges, source/unlock status.
- Core metrics: Energy cost (`EN`), Cooldown (steps + formatted seconds at 60 Hz), Charges (`maxCharges`), Range & AoE radius (`m`), Damage multiplier (`x`), Delivery & dodge-cancelable badge.
- Tags: Damage/ailment tags (`shock`, `burn`, `poison`, `cryo`, reactions) and Paint synergy tags (`CYAN`, `AMBER`, `OCHRE`, `CRIMSON`, `WHITE`, `FOAM`, `VOID`).
- **Augmentation / Modifier Nodes:** A dedicated list rendered from `SkillAugmentationNode[]` returned by registered `SkillModifierProvider`s:
  ```ts
  export interface SkillAugmentationNode {
    readonly id: string;
    readonly name: string;
    readonly source: 'chassis' | 'passive' | 'rune' | 'gear' | string;
    readonly active: boolean;
    readonly unlockHint?: string;
    readonly summary: string;
  }
  ```
  Out of the box, the built-in Chassis Profile modifier provider surfaces active `earlyBonus`, `midPerk`, and `endgameKeystone` modifiers from `CHASSIS_PROFILES`, while future passive tree or rune systems register additional providers without changing the inspector DOM.

### 4. Skinnability via `skinTokens.css` & Provider Registry
- **Skinnable styling:** All colors, surfaces, borders, radii, typography, and accent tokens in `skillLoadoutPanel.ts` reference semantic `--skin-*` CSS custom properties (e.g., `var(--skin-surface, #050507)`, `var(--skin-accent, #18e0d0)`, `var(--skin-keycap, #ffb347)`, `var(--skin-border, #3a3d45)`, `var(--skin-text, #f5f5f7)`, `var(--skin-text-muted, #a4a7b0)`, `var(--skin-danger, #ff5c5c)`, `var(--skin-radius, 0px)`). Changing `skinTokens.css` re-themes the entire configurator without JS edits; if `skinTokens.css` is not loaded in an isolated unit/browser test, fallbacks match the existing dark-noir `skillBar.ts` palette.
- **Provider Registry (`skillProviderRegistry.ts`):** Exposes `registerSkillCategoryProvider(provider)` and `registerSkillModifierProvider(provider)` with deterministic ordering by `order` + `id`. Built-in providers register `chassis` and `item_granted` categories; future packs/expansions plug in cleanly.

### 5. Save Persistence & Backward Compatibility
- `ExtendedSaveData` adds optional `skillLoadout?: [string | null, string | null, string | null, string | null]`.
- Existing saves without `skillLoadout` hydrate cleanly via `resolveSaveDefaults()` to `[null, null, null, null]` and fall back to `syncGrantedSkills()` auto-assignment.
- On `applySkillLoadoutSave(sim, save)`, each persisted slot `0..3` is re-validated against current equipped gear and chassis level so tampered or stale bindings are safely cleared rather than granting unowned skills.

## Performance & Accessibility Budgets

- **Zero closed-state overhead:** When `overlay.state !== 'skillLoadout'`, `skillLoadoutPanel.update()` short-circuits immediately with zero DOM writes and zero allocations.
- **Keyboard & ARIA:** `role="dialog"`, `aria-modal="true"`, `aria-label="Skill Loadout Configurator"`, arrow-key / Tab focus traversal across slots `1`–`4` and skill cards, `aria-disabled` on locked assignments, and `@media (prefers-reduced-motion: reduce)` disabling transitions.
