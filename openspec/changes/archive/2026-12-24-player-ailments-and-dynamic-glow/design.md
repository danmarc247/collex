# Design: Player Ailments and Dynamic Glow

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../../AGENTS.md) (fixed-step `1/60 s`, `src/sim` has no `three`/DOM imports, `three/webgpu` + `three/tsl` only, `?forceWebGL=1` parity).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS trait design, fixed-step ordering, save/snapshot schemas)
  - `threejs-webgpu-tsl` (TSL `userData` uniforms, persistent `PointLight` without recompilation)
  - `look-and-lighting` (gritty industrial palette, bloom clamp, dark corridor readability)
  - `game-feel` (waveform signatures, dodge-shed feedback, HUD clarity)
  - `ui-input-accessibility` (HTML/CSS HUD chips, WCAG AA, color-blind-safe labels)
  - `test-strategy` & `verify-game` (unit tests, Chromium browser test, golden checks)

## Architecture & File Map

### 1. Simulation (`src/sim/` — zero `three`, zero DOM)
- **State** (`src/sim/systems/ailments.ts`): `AilmentId = 'burn' | 'poison' | 'shock'` and one `AilmentSlot` each (`buildup`, `active`, `stacks`, `remainingSteps`, `tickTimer`, `immunitySteps`, `sinceBuildupSteps`), kept per simulation world. `clearPassingEffects` clears them on every arrival at a hub. The first plan asked for an ECS trait; there is one player, so the record per world does the same with less.
- **`src/sim/systems/ailments.ts`** (new):
  - `AILMENT_DEFS: Record<AilmentId, AilmentDef>` data table (thresholds, decay, durations, stack caps, tick intervals, DoT, immunity, combat modifiers).
  - `applyAilmentBuildup(sim, ailment, rawAmount, source?)`: applies resistance scaling (`resistBurnPct`, `resistPoisonPct`, `resistShockPct`), floor paint synergy (`Paint.CYAN` +35% shock buildup), checks `immunitySteps`, triggers activation/stacking, emits `ailmentBuildup` / `ailmentApply`.
  - `cleanseAilment(sim, ailment, reason)` and `shedBurnOnDodge(sim)`: deterministic counterplay helpers called from `playerStep` (on dodge) and `stimStep` (on stim).
  - `ailmentStep(sim)`: runs every fixed step in `src/sim/step.ts` right after `pendingHitStep` and `explosionStep`, before `stimStep` and `ratingStep`.
  - `ailmentIncomingDamageMult(sim)` and `ailmentHealMult(sim)`: read-only query helpers consumed by `combat.ts` and `player.ts`.
- **`src/sim/events.ts`**:
  - Add `ailmentBuildup`, `ailmentApply`, `ailmentTick`, `ailmentExpire`, `ailmentCleanse` variants to `SimEvent`.
- **`src/sim/items/types.ts`** & **`src/sim/items/affixes.ts`** (incremental):
  - Add `resistBurnPct`, `resistPoisonPct`, `resistShockPct` to `STAT_KEYS` with default `0` in stats aggregation.
  - Rolls (`resistAffixes.data.ts`, `resistRoll.ts`), modest first values:

    | Resistance | Slots | Level 1 roll | Level 30 roll |
    |---|---|---|---|
    | Burn | chest, gloves, boots | 6 to 12 % | 8 to 15 % |
    | Poison | head, chest, lanyard | 6 to 12 % | 8 to 15 % |
    | Shock | head, gloves, boots | 6 to 12 % | 8 to 15 % |

    At most three worn pieces carry the same one, so gear alone reaches 46 % at level 30, near the middle Foundry heat shield (45 %) and far below the 90 % limit. Burn resistance also lowers heat from Foundry hazards, whose code already read this stat.
  - A resistance replaces the last flat or plain affix, so affix counts and sale values stay the same. Its seed comes from the item (id, base, tier, level, rolled affixes), so the loot stream does not move. A comparison of 20,000 generated items before and after: 2,017 changed, all tier 2+ armour, each in exactly one affix.
  - Rerolls and crafting cannot give a resistance; they can replace one.
- **`src/sim/summary.ts`** & **`src/sim/debugSandbox.ts`**:
  - Expose `ailments` in `SimSummary.player` for `window.__game.snapshot()`.
  - Add a debug command `{ type: 'apply_ailment', ailment: AilmentId, amount: number }` so Playwright/Chromium tests and the Tab debug console can trigger ailments deterministically.

### 2. Rendering (`src/game/view/` — `three/webgpu` + `three/tsl` only)
- **`src/game/view/actors/heroMesh.ts`**:
  - Extend `createHeroMaterial()` with TSL `userData` nodes:
    - `ailmentColor` (`userData('ailmentColor', 'vec3')` or three scalar floats `ailmentR`, `ailmentG`, `ailmentB` for maximum WebGPU/WebGL2 `userData` compatibility).
    - `ailmentStrength` (`userData('ailmentStrength', 'float')`, clamped `0..1`).
  - Blend the ailment emissive into the Fresnel rim and visor/seam accent in `m.emissiveNode`, clamped so peak emissive never exceeds `3.2`.
- **`src/game/view/actors/playerGlow.ts`** (new):
  - Pure view controller owning one persistent `THREE.PointLight(0x37e6ff, 1.1, 6.5, 2)` (`name = 'k04_player_light'`, `castShadow = false`) attached to the player rig at `y = 1.25`.
  - Computes target color, intensity, radius, and deterministic phase waveform from `(ailments, hpRatio, playerState, staticDebt, renderTime, qualityTier)`:
    - `burn`: `#ff6a1a`, multi-harmonic flicker (`0.82 + 0.18 * sin(t*19) * cos(t*7.3)`).
    - `poison`: `#76e62e`, slow viscous pulse (`0.78 + 0.22 * sin(t*3.2)`).
    - `shock`: `#7ceeff`, stepped high-frequency arc crackle.
    - Multi-ailment: deterministic weighted blend by `(stacks / maxStacks)` with peak clamp.
  - Writes `k04_body.userData` glow parameters and updates `k04_player_light` in-place (zero allocations per frame).
- **`src/game/view/actors/index.ts`**:
  - Instantiate `PlayerGlow` when creating the hero rig, call `playerGlow.sync(...)` in `ActorsView.sync()`, and dispose cleanly on teardown.
- **`src/game/view/fx/index.ts`**:
  - Subscribe to `ailmentApply` / `ailmentTick` / `ailmentCleanse` `SimEvent`s to trigger subtle existing particle/flash bursts (skipped on quality tier `low`).

### 3. HUD (`src/game/hud/`)
- Copy compact ailment chip array (`{ id, label, active, stacks, remainingPct, buildupPct, immunityPct }`) into the HUD store each frame alongside HP/energy.
- Render brutalist industrial status chips in HTML/CSS (`hud.css`) with WCAG-AA contrast and distinct text/glyphs (`BURN`, `TOXIN`, `ARC`).

## Data Flow

```text
Enemy/Hazard/Debug -> applyAilmentBuildup() -> ailment state of the world
  -> ailmentStep() (fixed 1/60s: decay, DoT, expiry, immunity, SimEvents)
  -> ActorsView.sync() -> PlayerGlow (1 persistent PointLight + heroMesh TSL userData)
  -> HUD store sync -> HTML/CSS ailment counter chips
```

## Decision (24 December 2026)

Task 3.3 (full verify and pictures) is removed. The one shared verify run of the lead and the owner acceptance of 23 December 2026 (looks count as accepted for now, each with a REVIEW jump) cover it; this change does not repeat them.
