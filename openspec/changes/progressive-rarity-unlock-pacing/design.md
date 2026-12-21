# Design: Progressive Rarity Unlock Pacing

## Context

See [proposal.md](./proposal.md) for motivation. `tier.ts` gates by the level it is given, which is the enemy's level; shops, gambling, bounties and Foundry loot do not use that gate. `rarityPacing.ts` holds pity, milestones and a save field, but nothing calls it in play. This change introduces campaign-wide progressive rarity gating across simulation, economy, audio, 3D FX, and HUD.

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
- Gate every item source by one ceiling that depends only on campaign progress (tier 6 keeps its own rule).
- Persist pity counters, `bossMilestones` and `actVFinaleCleared` in `SaveData` (the field exists).
- Enforce campaign rarity caps inside `restock()` and `gamble()` so Outpost shops never spoil future tiers.
- Scale drop beam height/radius/gain, audio stingers, `WorldTextLayer` callouts, and HUD unlock toasts monotonically across Tiers 1–6.

**Non-Goals:**
- Changing item stat math, affix value ranges, calibration formulas, or salvage values (`item-stats`).
- Rewriting level generation or enemy spawn rosters (only wiring drop source context and rare chest/boss flags).

## Architecture & Decisions

### 1. One ceiling and one curve
- `rarityCeiling(progress)` in `rarityPacing.ts` reads cleared zones and `bossMilestones`: 1, then 2 after `corroded_noir`, 3 after `inst1_capstone`, 4 after `inst2_foundry`, 5 after `inst3_gallery`. Tier 6 keeps its Act V and Stacks rule. It replaces `resolveCampaignCeiling()` and `resolveProgressiveRarityStatus()`.
- `pacingLevel(progress, characterLevel)` is the lower of the character level and the target level of the furthest unlocked zone (1, 3, 5, then 7, 9, 11, then 13 and so on).
- `computeDynamicRarityDistribution()` stays the only curve. Callers pass the pacing level and the ceiling; shares above the ceiling go to tier 1.
- Item level, and so item power, still follows the enemy. Only the tier changes.
- **Why progress and not a higher level gate:** level 13 is reached on the first floor, so any level gate low enough to matter later passes there within minutes.
- **Why cap the level too:** at level 13 the curve gives about 23 % Uncommon. Without the cap, green items would arrive as a flood and not slowly.
- Foundry loot tables keep their item themes and roll the tier through the same function.

### 2. Deterministic Pity & First-Kill Milestones (`src/sim/traits.ts`, `src/sim/save.ts`, `src/sim/systems/combat.ts`)
- Add `LootProgress` (or extend `Run` + `SaveSchema` v2→v3 migration) holding:
  - no stored ceiling: `maxUnlockedTier` is derived from progress on load and starts at `1`
  - `pityMisses: number` (counts eligible item drops missing the current chase tier)
  - `bossMilestones: Record<BossMilestoneId, boolean>` (`inst1_capstone`, `inst2_foundry`, `inst3_gallery`, `inst4_bleach`, `inst5_finale`)
  - `actVFinaleCleared: boolean`
- On boss kill (`combat.ts`), check `bossMilestones[id]`: if false, mark cleared, force minimum tier (`3`, `4`, `5`, `5`, `6`/`5` based on milestone), and emit `{ type: 'rarityUnlock', tier, source }` if `tier > maxUnlockedTier` (the defeated boss raises the derived ceiling).
- On any eligible item drop (`drops.ts` / `combat.ts`), if rolled tier `< chaseTier` (for the current gate), increment `pityMisses`; once `pityMisses >= PITY_THRESHOLD[chaseTier]`, escalate the drop to `chaseTier` and reset `pityMisses = 0` (also resets on natural hit).

### 3. Vendor & Gamble Tier Gating (`src/sim/economy/index.ts`, `src/sim/economy/tuning.ts`)
- Pass `maxUnlockedTier` (and `actVFinaleCleared`, `friction`, `depth`) into `restock()` and `EconomyCtx`.
- Filter `merchant`, `gaffer`, `supervisor`, and `gamble()` tier candidate lists by `t <= maxUnlockedTier` (and enforce T6 unlock gate in `gamble()`). When `maxUnlockedTier < 3`, `gaffer` and `supervisor` have no stock. `gamble()` gains a Tier 1 weight that is used only while the ceiling is 1.
- **Alternative**: Hard-locking vendors offline early was rejected because players still benefit from buying/gambling within their earned tier band.

### 4. Escalating Drop Presentation (`src/game/view/fx/`, `src/engine/audio/`, `src/game/hudSync.ts`, `src/game/hud/`)
- **`src/game/view/fx/fx-tuning.ts` & `drops.ts`**: Add per-tier beam profiles (`BEAM_PER_TIER[1..6]` scaling height `1.8 m -> 6.8 m`, glow/core radius, pulse speed, and gain) while preserving `TIER_RING_SIDES` polygon decals and Tier 6 chromatic split. Zero per-frame allocations; WebGPU + `?forceWebGL=1` compatible.
- **`src/engine/audio/sounds.ts`**: Wire `rarityUnlock` event to a dedicated tier-discovery stinger while keeping escalating `drop_t1`..`drop_t6` synth presets.
- **`src/game/view/fx/worldText.ts`, `hudSync.ts`, `hud/`**: Spawn Tier 3+ world callouts styled with `TIER_DESIGNATIONS` / `TIER_NAMES` and push compact non-blocking HUD discovery toasts on `rarityUnlock`.

## Risks / Trade-offs

- **Existing rulebook tests assert ungated Level 1 Tier 3–5 drops and Level 1 Tier 3–5 vendor/gamble rolls** (`tests/unit/rulebook/loot-tiers.test.ts`, economy tests) → Mitigation: update those rulebook test expectations in the same implementation commit per `AGENTS.md` and `openspec/` precedence.
- **Save format extension (`v: 2 -> 3`)** → Mitigation: the field exists already; ignore a stored `maxUnlockedTier` and derive it; keep the defaults (`pityMisses: 0`, empty `bossMilestones`, `actVFinaleCleared: false`) in `src/sim/save.ts`.
- **Fewer upgrades early** may make Zone 1 harder. Common items still grow with level. Check with the autoplay bot and the time-to-kill tests.
- **Green in the comparison view** belongs to the UI polish session (`src/game/hud/**`); the new colour is a look change and needs the owner's sign-off.
