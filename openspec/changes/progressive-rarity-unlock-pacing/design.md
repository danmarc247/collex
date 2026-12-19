# Design: Progressive Rarity Unlock Pacing

## Context

See [proposal.md](./proposal.md) for motivation. Currently `src/sim/items/tier.ts` and `src/sim/economy/index.ts` allow Tiers 3–5 to drop and appear in hub shops at Level 1, and neither `Run` nor `SaveData` tracks rarity unlock progression, pity dry spells, or boss first-kill milestones. This change introduces campaign-wide progressive rarity gating across simulation, economy, audio, 3D FX, and HUD.

## Governing Rules & Applicable Skills

- Binding rules: [AGENTS.md](../../../AGENTS.md) (pure deterministic `1/60 s` sim in `src/sim/` with zero `three`/DOM imports, WebGPU + `?forceWebGL=1` parity, read-only views/HUD).
- Applicable skills in `.agents/skills/`:
  - `game-systems` (ECS world traits, `SaveData` schema migration, deterministic `sim.rng.loot` usage, `SimEvent` emission)
  - `threejs-webgpu-tsl` (instanced `InstancedMesh` + TSL `MeshBasicNodeMaterial` beams, `SpriteNodeMaterial` world text, WebGL 2 parity)
  - `game-audio` (procedural ZzFX/Tone drop stingers and unlock fanfares in `src/engine/audio/sounds.ts`)
  - `game-feel` & `ui-input-accessibility` (escalating multi-channel drop feedback, color-blind polygon rings + text labels, WCAG-AA HUD callout toasts)
  - `test-strategy` & `verify-game` (unit determinism tests, Chromium browser tests, `npm run verify`)

## Goals / Non-Goals

**Goals:**
- Gate item rarity weights (`tierWeights`, `rollTier`, `rollDrops`) strictly by Installment (`1..5`), level band, drop source (`mob`, `elite`, `boss`, `capstone`, `rare_chest`, `stacks`), `friction`, and Act V finale completion.
- Persist deterministic pity counters (`misses`, `chaseTier`), `maxUnlockedTier`, `bossMilestones`, and `actVFinaleCleared` in ECS traits and `SaveData`.
- Enforce campaign rarity caps inside `restock()` and `gamble()` so Outpost shops never spoil future tiers.
- Scale drop beam height/radius/gain, audio stingers, `WorldTextLayer` callouts, and HUD unlock toasts monotonically across Tiers 1–6.

**Non-Goals:**
- Changing item stat math, affix value ranges, calibration formulas, or salvage values (`item-stats`).
- Rewriting level generation or enemy spawn rosters (only wiring drop source context and rare chest/boss flags).

## Architecture & Decisions

### 1. Campaign Gate Resolution (`src/sim/items/tier.ts`, `src/sim/items/tuning.ts`, `src/sim/items/drops.ts`)
- Extend `TierContext` and `DropContext` with optional `installment?: 1 | 2 | 3 | 4 | 5`, `source?: 'mob' | 'elite' | 'boss' | 'capstone' | 'rare_chest' | 'stacks'`, `scene?: SceneId`, `depth?: number`, and `actVFinaleCleared?: boolean`.
- When `installment` is omitted, derive it deterministically from `level` bands (`1..6 -> 1`, `7..12 -> 2`, `13..16 -> 3`, `17..22 -> 4`, `23+ -> 5`) so existing level-driven callers remain ergonomic.
- Compute `tierUnlockMask(ctx)` returning per-tier eligibility (`Record<Tier, boolean>`):
  - **Installment I (1–6)**: T1–T2 always; T3 only when `elite || boss || source === 'capstone'`; T4–T6 false.
  - **Installment II (7–12)**: T1–T3 always; T4 only when `source === 'capstone' || source === 'rare_chest'`; T5–T6 false.
  - **Installment III (13–16)**: T1–T4 (T4 boosted on elites/bosses); T5 only when `boss || source === 'capstone'`; T6 false.
  - **Installment IV (17–22)**: T1–T5; T6 false.
  - **Installment V & Endless Stacks (23+)**: T1–T5; T6 true **only** when `friction > 0 && (actVFinaleCleared || (scene === 'stacks' && (depth >= STACKS_T6_MIN_DEPTH || friction >= STACKS_T6_MIN_FRICTION)))`.
- **Rationale / Alternative**: Masking weights in `tierWeights()` before `rng.weighted()` guarantees zero chance for locked tiers while preserving `TIER_BASE_WEIGHT`, `TIER_ELITE_MULT`, and `TIER_BOSS_MULT` shapes for unlocked tiers. Also add `TIER_DESIGNATIONS` (`Issue`, `Field-Modified`, `Contraband`, `Auteur Relic`, `Socketed Rig Frame`, `Unredacted Paradox`) in `tuning.ts` while keeping `TIER_NAMES` unchanged for backward compatibility with existing UI/tests.

### 2. Deterministic Pity & First-Kill Milestones (`src/sim/traits.ts`, `src/sim/save.ts`, `src/sim/systems/combat.ts`)
- Add `LootProgress` (or extend `Run` + `SaveSchema` v2→v3 migration) holding:
  - `maxUnlockedTier: Tier` (starts at `2`)
  - `pityMisses: number` (counts eligible item drops missing the current chase tier)
  - `bossMilestones: Record<BossMilestoneId, boolean>` (`inst1_capstone`, `inst2_foundry`, `inst3_gallery`, `inst4_bleach`, `inst5_finale`)
  - `actVFinaleCleared: boolean`
- On boss kill (`combat.ts`), check `bossMilestones[id]`: if false, mark cleared, force minimum tier (`3`, `4`, `5`, `5`, `6`/`5` based on milestone), and emit `{ type: 'rarityUnlock', tier, source }` if `tier > maxUnlockedTier` (updating `maxUnlockedTier`).
- On any eligible item drop (`drops.ts` / `combat.ts`), if rolled tier `< chaseTier` (for the current gate), increment `pityMisses`; once `pityMisses >= PITY_THRESHOLD[chaseTier]`, escalate the drop to `chaseTier` and reset `pityMisses = 0` (also resets on natural hit).

### 3. Vendor & Gamble Tier Gating (`src/sim/economy/index.ts`, `src/sim/economy/tuning.ts`)
- Pass `maxUnlockedTier` (and `actVFinaleCleared`, `friction`, `depth`) into `restock()` and `EconomyCtx`.
- Filter `merchant`, `gaffer`, `supervisor`, and `gamble()` tier candidate lists by `t <= maxUnlockedTier` (and enforce T6 unlock gate in `gamble()`). When `maxUnlockedTier < 3`, `gaffer` and `supervisor` stock Tier 2 gems (or Tier 1–2 equivalents) instead of Tier 3.
- **Alternative**: Hard-locking vendors offline early was rejected because players still benefit from buying/gambling within their earned tier band.

### 4. Escalating Drop Presentation (`src/game/view/fx/`, `src/engine/audio/`, `src/game/hudSync.ts`, `src/game/hud/`)
- **`src/game/view/fx/fx-tuning.ts` & `drops.ts`**: Add per-tier beam profiles (`BEAM_PER_TIER[1..6]` scaling height `1.8 m -> 6.8 m`, glow/core radius, pulse speed, and gain) while preserving `TIER_RING_SIDES` polygon decals and Tier 6 chromatic split. Zero per-frame allocations; WebGPU + `?forceWebGL=1` compatible.
- **`src/engine/audio/sounds.ts`**: Wire `rarityUnlock` event to a dedicated tier-discovery stinger while keeping escalating `drop_t1`..`drop_t6` synth presets.
- **`src/game/view/fx/worldText.ts`, `hudSync.ts`, `hud/`**: Spawn Tier 3+ world callouts styled with `TIER_DESIGNATIONS` / `TIER_NAMES` and push compact non-blocking HUD discovery toasts on `rarityUnlock`.

## Risks / Trade-offs

- **Existing rulebook tests assert ungated Level 1 Tier 3–5 drops and Level 1 Tier 3–5 vendor/gamble rolls** (`tests/unit/rulebook/loot-tiers.test.ts`, economy tests) → Mitigation: update those rulebook test expectations in the same implementation commit per `AGENTS.md` and `openspec/` precedence.
- **Save format extension (`v: 2 -> 3`)** → Mitigation: provide deterministic `migrate()` defaults (`maxUnlockedTier: 2`, `pityMisses: 0`, empty `bossMilestones`, `actVFinaleCleared: false`) in `src/sim/save.ts`.
